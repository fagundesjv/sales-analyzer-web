"use client";
import {useEffect,useState} from "react";

const key="sales-v2-integrated-theme";
function readDark(){
  try{return window.localStorage.getItem(key)!=="light";}
  catch{return true;}
}
// Both surfaces are mounted only after the client has resolved the address.
export function useSalesTheme(){
  const [dark,setDark]=useState(readDark);
  useEffect(()=>{
    function sync(event){if(event.key===key||event.key===null)setDark(readDark());}
    window.addEventListener("storage",sync);
    return ()=>window.removeEventListener("storage",sync);
  },[]);
  useEffect(()=>{
    for(const tag of document.querySelectorAll('meta[name="theme-color"]')){
      tag.content=dark?"#0b0b0b":"#ffffff";
    }
  },[dark]);
  function changeTheme(){
    try{window.localStorage.setItem(key,dark?"light":"dark");}catch{/* A private session can still switch. */}
    setDark(!dark);
  }
  return [dark,changeTheme];
}
