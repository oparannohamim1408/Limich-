export const firebaseConfig = {
  apiKey: "AIzaSyBg2PtuND3KFEX7nCACTkxAvQqNXMXaSpI",
  authDomain: "limich.firebaseapp.com",
  projectId: "limich",
  storageBucket: "limich.firebasestorage.app",
  messagingSenderId: "431815344575",
  appId: "1:431815344575:web:62f3aea53ff5ad5a92e10a",
  measurementId: "G-44CLSJ5ZZY"
};

// Premium payment-er number. XXXXXXXXX er jaygay apnar asol bKash/Nagad number din.
export const payment = { bKash: "01XXXXXXXXX", Nagad: "01XXXXXXXXX" };

// Premium plan ar daam (BDT). Chaile badlate paren.
export const plans = [
  { name: "1 month",   months: 1,  price: 199 },
  { name: "3 months",  months: 3,  price: 499 },
  { name: "12 months", months: 12, price: 1499 }
];
