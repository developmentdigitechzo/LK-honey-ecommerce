/** Re-mounted on every navigation: a soft fade-in between pages (off under reduced motion). */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="lk-page-in flex flex-col flex-1 min-h-0">{children}</div>;
}
