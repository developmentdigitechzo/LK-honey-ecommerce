const { NextRequest } = require("next/server");
const routes = {
 orders: "@/app/api/orders/route", customers: "@/app/api/customers/route", login: "@/app/api/customers/login/route",
 forgot: "@/app/api/customers/forgot/route", reset: "@/app/api/customers/reset/route", contact: "@/app/api/contact/route",
 subscribers: "@/app/api/subscribers/route", reviews: "@/app/api/reviews/route", coupons: "@/app/api/coupons/route",
 notify: "@/app/api/notify-me/route", quote: "@/app/api/quote/route", create: "@/app/api/create-order/route",
 verify: "@/app/api/verify-payment/route", status: "@/app/api/order-status/route", upload: "@/app/api/upload/route",
};
const origErr = console.error; console.error = () => {};
(async()=>{
 for (const [n, m] of Object.entries(routes)) {
  const r = require(m);
  for (const body of ["not json", "null", "[]", "{}"]) {
   const req = new NextRequest("http://localhost/x", {method:"POST", body, headers:{"content-type":"application/json","x-forwarded-for":"1.2.3."+Math.floor(Math.random()*250)}});
   try { const res = await r.POST(req); const j = await res.json(); console.log(n, JSON.stringify(body), res.status, JSON.stringify(j).slice(0,110)); } catch(e) { console.log(n, body, "THROW", e.message); }
  }
 }
 const c = require(routes.contact), s = require(routes.subscribers);
 for (const [r, b] of [[c,{name:123,email:"a@b.co",message:"x"}],[c,{name:"a",email:"a@b.co",message:"x".repeat(2e6)}],[c,{name:"a",email:"not-an-email",message:"x"}],[s,{email:123}],[s,{email:"a@b.co",source:"x".repeat(5000)}]]) {
   const req = new NextRequest("http://localhost/x", {method:"POST", body: JSON.stringify(b), headers:{"x-forwarded-for":"9.9.9."+Math.floor(Math.random()*250)}});
   const res = await r.POST(req); console.log("typed", res.status, JSON.stringify(await res.json()).slice(0,140));
 }
})();
