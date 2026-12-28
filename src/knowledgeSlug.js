function slugify(value,options={}) {
 const maxLength=Number.isInteger(options.maxLength)&&options.maxLength>0?options.maxLength:80;
 return String(value||'').normalize('NFKD').replace(/[\u0300-\u036f]/g,'').toLowerCase().replace(/[^a-z0-9]+/g,'-').replace(/^-+|-+$/g,'').slice(0,maxLength).replace(/-+$/g,'');
}
function uniqueSlug(value,existing=[],options={}) {
 if(!Array.isArray(existing))throw new TypeError('Existing slugs must be an array.');
 const maxLength=Number.isInteger(options.maxLength)&&options.maxLength>0?options.maxLength:80,base=slugify(value,{maxLength})||'article',used=new Set(existing.map(x=>String(x).toLowerCase()));
 if(!used.has(base.toLowerCase()))return base;
 let index=2,candidate=base;
 while(used.has(candidate.toLowerCase())){const suffix='-'+index++;candidate=base.slice(0,Math.max(1,maxLength-suffix.length))+suffix;}
 return candidate;
}
module.exports={slugify,uniqueSlug};