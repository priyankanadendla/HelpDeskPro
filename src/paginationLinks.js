function buildPaginationLinks({baseUrl,cursor,nextCursor,previousCursor,limit=20}={}) {
 if(typeof baseUrl!=='string'||!baseUrl.trim())throw new TypeError('A base URL is required.');
 const parsed=new URL(baseUrl),add=value=>{const url=new URL(parsed.toString());if(value==null||value==='')url.searchParams.delete('cursor');else url.searchParams.set('cursor',String(value));url.searchParams.set('limit',String(limit));return url.toString();};
 return {self:add(cursor),next:nextCursor==null?null:add(nextCursor),previous:previousCursor==null?null:add(previousCursor)};
}
module.exports={buildPaginationLinks};