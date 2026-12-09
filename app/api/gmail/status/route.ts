import { NextRequest, NextResponse } from "next/server";
import { and, asc, eq, inArray } from "drizzle-orm";
import { getDb } from "@/db";
import { activityLogs, documentSendBatches, emailAccounts, emailCampaigns } from "@/db/schema";
import { gmailConfigured, hasDeliveryScope } from "@/lib/gmail";
import { maxSenderAccounts, nextDefaultAfterRemoval, pickSenderAccount } from "@/lib/sender-accounts";

const GMAIL_SEND_SCOPE="https://www.googleapis.com/auth/gmail.send";
const ACTIVE=["READY","RUNNING","PAUSED"];
const ownerId = () => "local-preview-user";
const maxAccounts = () => maxSenderAccounts({ MAX_SENDER_ACCOUNTS: process.env.MAX_SENDER_ACCOUNTS });

export async function GET() {
  const owner=ownerId(); const db=getDb();
  const rows=await db.select({needsReconnect:emailAccounts.needsReconnect,id:emailAccounts.id,email:emailAccounts.email,isDefault:emailAccounts.isDefault,connectedAt:emailAccounts.connectedAt,scopes:emailAccounts.scopes}).from(emailAccounts).where(and(eq(emailAccounts.ownerId,owner),eq(emailAccounts.provider,"GMAIL"))).orderBy(asc(emailAccounts.id));
  const accounts=rows.map(row=>{
    const hasSendScope=row.scopes.split(/\s+/).includes(GMAIL_SEND_SCOPE);
    const deliveryEnabled=hasDeliveryScope(row.scopes)&&!row.needsReconnect;
    return { id:row.id, email:row.email, isDefault:row.isDefault, connectedAt:row.connectedAt, connected:hasSendScope&&!row.needsReconnect, needsReconnect:!hasSendScope||!deliveryEnabled||row.needsReconnect, deliveryEnabled, scopes:row.scopes.split(/\s+/).filter(Boolean) };
  });
  // Campos antigos descrevem a conta padrão (compatibilidade).
  const main=pickSenderAccount(accounts);
  return NextResponse.json({ accounts, maxAccounts:maxAccounts(), scopes:main?.scopes||[], configured:gmailConfigured(), connected:accounts.some(account=>account.connected), deliveryEnabled:Boolean(main?.deliveryEnabled), needsReconnect:Boolean(main?.needsReconnect), account:main?{email:main.email,connectedAt:main.connectedAt}:null });
}

export async function PATCH(request:NextRequest) {
  const owner=ownerId(); const body=await request.json().catch(()=>null) as {id?:unknown}|null; const id=Number(body?.id);
  if(!Number.isSafeInteger(id)||id<=0)return NextResponse.json({error:"Conta inválida."},{status:400});
  const done=await getDb().transaction(async tx=>{
    const [target]=await tx.select({id:emailAccounts.id}).from(emailAccounts).where(and(eq(emailAccounts.id,id),eq(emailAccounts.ownerId,owner),eq(emailAccounts.provider,"GMAIL"))).for("update");
    if(!target)return false;
    // Libera a padrão atual antes de marcar a nova: o índice parcial só admite uma.
    await tx.update(emailAccounts).set({isDefault:false}).where(and(eq(emailAccounts.ownerId,owner),eq(emailAccounts.isDefault,true)));
    await tx.update(emailAccounts).set({isDefault:true}).where(eq(emailAccounts.id,id));
    return true;
  });
  return done?NextResponse.json({ok:true}):NextResponse.json({error:"Conta não encontrada."},{status:404});
}

export async function DELETE(request:NextRequest) {
  const owner=ownerId(); const id=Number(new URL(request.url).searchParams.get("id"));
  if(!Number.isSafeInteger(id)||id<=0)return NextResponse.json({error:"Informe a conta a desconectar."},{status:400});
  const result=await getDb().transaction(async tx=>{
    const rows=await tx.select({id:emailAccounts.id,email:emailAccounts.email,isDefault:emailAccounts.isDefault}).from(emailAccounts).where(and(eq(emailAccounts.ownerId,owner),eq(emailAccounts.provider,"GMAIL"))).for("update");
    const target=rows.find(row=>Number(row.id)===id);
    if(!target)return {status:404 as const};
    const [campaign]=await tx.select({id:emailCampaigns.id}).from(emailCampaigns).where(and(eq(emailCampaigns.ownerId,owner),eq(emailCampaigns.accountId,id),inArray(emailCampaigns.status,ACTIVE))).limit(1);
    const [batch]=await tx.select({id:documentSendBatches.id}).from(documentSendBatches).where(and(eq(documentSendBatches.ownerId,owner),eq(documentSendBatches.accountId,id),inArray(documentSendBatches.status,ACTIVE))).limit(1);
    if(campaign||batch)return {status:409 as const};
    const promote=nextDefaultAfterRemoval(rows,id);
    await tx.delete(emailAccounts).where(eq(emailAccounts.id,id));
    if(promote!==null)await tx.update(emailAccounts).set({isDefault:true}).where(eq(emailAccounts.id,promote));
    await tx.insert(activityLogs).values({ownerId:owner,companyId:null,type:"GMAIL_DISCONNECTED",description:`Conta ${target.email} desconectada`,createdAt:new Date()});
    return {status:200 as const};
  });
  if(result.status===404)return NextResponse.json({error:"Conta não encontrada."},{status:404});
  if(result.status===409)return NextResponse.json({error:"Esta conta está em uso por uma campanha ou envio em andamento. Pause ou conclua antes de desconectar."},{status:409});
  return NextResponse.json({ok:true});
}
