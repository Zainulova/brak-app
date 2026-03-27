import { initializeApp } from "firebase/app";
import { getDatabase } from "firebase/database";

const firebaseConfig = {
  apiKey: "AIzaSyB9HxiS5FF8Cd733PcfRYLnj5h7-SilxXE",
  authDomain: "otbrakovka-90837.firebaseapp.com",
  databaseURL: "https://otbrakovka-90837-default-rtdb.firebaseio.com",
  projectId: "otbrakovka-90837",
  storageBucket: "otbrakovka-90837.appspot.com",
  messagingSenderId: "835709100742",
  appId: "1:835709100742:web:74634d04b7dedd659e6dc7"
};

const app = initializeApp(firebaseConfig);
export const db = getDatabase(app);
