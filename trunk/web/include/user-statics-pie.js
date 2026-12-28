/**
 * user-statics-pie.js
 * 旧版用户信息页统计饼图（依赖 include/pie.js 的 Pie 类）。
 */

var y= new Array ();
var x = new Array ();
var dt=document.getElementById("statics");
var data=dt.rows;
var n;
for(var i=3;dt.rows[i].id!="pie";i++){
n=dt.rows[i].cells[0];
n=n.innerText || n.textContent;
x.push(n);
n=dt.rows[i].cells[1].firstChild;
n=n.innerText || n.textContent;
//alert(n);
n=parseInt(n);
y.push(n);
}
var mypie= new Pie("PieDiv");
mypie.drawPie(y,x);
//mypie.clearPie();
