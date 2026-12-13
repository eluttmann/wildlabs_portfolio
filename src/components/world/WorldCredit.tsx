import Image from "next/image";
import { worldModelProviders, type WorldModelProviderId } from "./worldModels";

/** Which world model rendered the background: a small line over the world's bottom-right corner. */
export function WorldCredit({ provider: id }: { provider: WorldModelProviderId }) {
  const provider = worldModelProviders[id];
  const logo = provider.logo;
  return (
    <p className="pointer-events-none absolute right-[max(16px,env(safe-area-inset-right))] bottom-4 flex items-center gap-1.5 text-[10px] leading-none tracking-[0.01em] text-paper/85 text-shadow-sm tablet:text-[11px]">
      <span>World model rendered via</span>
      {logo ? (
        <Image
          src={logo.src}
          alt={provider.name}
          width={logo.width}
          height={logo.height}
          unoptimized
          // The wordmark's letters are about 40% of the logo's height, so this lines them up with the text beside it.
          className="h-[13px] w-auto drop-shadow-sm tablet:h-[15px]"
        />
      ) : (
        <span className="font-medium">{provider.name}</span>
      )}
    </p>
  );
}
