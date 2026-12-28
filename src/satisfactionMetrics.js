function summarizeSatisfaction(responses = []) {
 if (!Array.isArray(responses)) throw new TypeError('Responses must be an array.');
 const ratings=responses.map(item=>Number(item&&item.rating));
 if(ratings.some(r=>!Number.isInteger(r)||r<1||r>5))throw new RangeError('Ratings must be integers from 1 to 5.');
 const counts={1:0,2:0,3:0,4:0,5:0};for(const rating of ratings)counts[rating]++;
 const total=ratings.length,average=total?ratings.reduce((s,r)=>s+r,0)/total:null,positive=ratings.filter(r=>r>=4).length;
 return {total,counts,average:average===null?null:Math.round(average*100)/100,positivePercent:total?Math.round(positive/total*10000)/100:null};
}
module.exports={summarizeSatisfaction};