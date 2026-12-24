import "./globals.css";
export const metadata = { title: "Acerte a Letra" };
export default function Layout({ children }: { children: React.ReactNode }) {
  return <html lang="pt-BR"><body><main className="mx-auto max-w-xl p-4">{children}</main></body></html>;
}
