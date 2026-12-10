export const ErrorText = ({ text }: { text: string }) =>
  text ? <p role="alert" className="my-2 rounded-lg bg-red-50 px-3 py-2 text-sm text-red-700">{text}</p> : null;

export function Thumb({ src, name, className = '' }: { src?: string; name: string; className?: string }) {
  return src ? (
    // Vendor images can come from any host, so a plain img is used.
    // eslint-disable-next-line @next/next/no-img-element
    <img src={src} alt={name} className={`aspect-square w-full rounded-lg object-cover ${className}`} />
  ) : (
    <div aria-hidden className={`flex aspect-square w-full items-center justify-center rounded-lg bg-emerald-50 text-5xl font-bold text-emerald-700 ${className}`}>
      {name.charAt(0)}
    </div>
  );
}
