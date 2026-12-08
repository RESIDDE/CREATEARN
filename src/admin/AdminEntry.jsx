import { useEffect } from "react";
import { useStore } from "../context/StoreContext";

/**
 * Admin isn't linked from the landing page. Open the app at /#admin to sign in to the admin side.
 * (Prototype only: there is no real admin login yet.)
 */
export function AdminEntry() {
  const { signIn } = useStore();
  useEffect(() => {
    signIn("admin");
  }, [signIn]);
  return <p className="mute">Opening the admin side…</p>;
}
