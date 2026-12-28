'use strict';
function validDate(v){const d=new Date(v);if(!Number.isFinite(d.getTime()))throw new TypeError('Valid date required.');return d;}
function startOfDay(v){const d=validDate(v);d.setHours(0,0,0,0);return d;}
function endOfDay(v){const d=validDate(v);d.setHours(23,59,59,999);return d;}
function createRange(from,to){const start=startOfDay(from),end=endOfDay(to);if(start>end)throw new RangeError('Start must not follow end.');return {start,end};}
function contains(range,value){const d=validDate(value);return d>=validDate(range.start)&&d<=validDate(range.end);}
module.exports={validDate,startOfDay,endOfDay,createRange,contains};