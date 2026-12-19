"use client";
import React from "react";
import {HubShell} from "@/components/HubShell";
import {EscrowWorkbench} from "@/components/EscrowWorkbench";
import type {EscrowStatePayload} from "@/components/EscrowWorkbench";
export default function Page(){
const [data,setData]=React.useState<EscrowStatePayload|null>(null);
const [error,fail]=React.useState(false);
React.useEffect(()=>{fetch('/api/escrow/state').then(r=>{if(!r.ok) throw Error();return r.json()}).then(setData).catch(()=>fail(true))},[]);
if(!data)return <main>{error?"无法加载账本，请检查服务并刷新":"正在读取账本…"}</main>;
return <HubShell><EscrowWorkbench data={data} onDataChange={setData} /></HubShell>}
