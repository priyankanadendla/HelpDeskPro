'use strict';
const FIELDS=new Set(['created_at','updated_at','priority','status','subject']);
function normalizeSort(input={}){return {field:FIELDS.has(input.field)?input.field:'created_at',direction:String(input.direction||'desc').toLowerCase()==='asc'?'asc':'desc'};}
function sortTickets(rows,input={}){if(!Array.isArray(rows))throw new TypeError('Tickets must be an array.');const {field,direction}=normalizeSort(input),factor=direction==='asc'?1:-1;return [...rows].sort((a,b)=>{const x=a[field]??'',y=b[field]??'';return typeof x==='number'&&typeof y==='number'?(x-y)*factor:String(x).localeCompare(String(y),undefined,{numeric:true,sensitivity:'base'})*factor;});}
module.exports={FIELDS,normalizeSort,sortTickets};