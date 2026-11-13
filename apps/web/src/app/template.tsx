/* A template remounts on every navigation, so the page gently fades in each time. */
export default function Template({ children }: { children: React.ReactNode }) {
  return <div className="page-enter">{children}</div>;
}
