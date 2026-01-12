import { initializeApp } from "firebase/app";
import { getAuth } from "firebase/auth";
import { getFirestore } from "firebase/firestore";

const firebaseConfig = {
  apiKey: "AIzaSyDdfST5zNdBYs09fZvGe9q3Pu88EbTZxoY",
  authDomain: "meimabaking-18ebb.firebaseapp.com",
  projectId: "meimabaking-18ebb",
  storageBucket: "meimabaking-18ebb.firebasestorage.app",
  messagingSenderId: "662119875498",
  appId: "1:662119875498:web:77f0e71e1902ef7af621d3",
  measurementId: "G-VB59NC75ZP"
};

const app = initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const db = getFirestore(app);