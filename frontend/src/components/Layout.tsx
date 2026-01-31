import { Outlet } from "react-router-dom";
import Navbar from "./Navbar";

type LayoutProps = { children?: React.ReactNode };

export default function Layout({ children }: LayoutProps) {
  return (
    <>
      <Navbar />
      <main className="container">
        {children ?? <Outlet />}
      </main>
    </>
  );
}
