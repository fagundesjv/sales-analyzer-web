"use client";
import {createContext, useContext} from "react";

/** Who is in, for the parts of a page that the route does not hand the session to. The frame provides it. */
export const StaffSession = createContext(null);
export const useSession = () => useContext(StaffSession);
