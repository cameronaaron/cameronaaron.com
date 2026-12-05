import Image from 'next/image';

interface ProfileImageProps {
  src: string;
  alt: string;
}

// Server Component. The portrait is the hero's LCP image and it does nothing
// but be a picture, so it ships no client JS at all: the pointer-tilt it used
// to carry cost a framer subscription and a hydration pass on the one element
// whose paint time is measured.
export default function ProfileImage({ src, alt }: ProfileImageProps) {
  return (
    // Static export disables next/image's automatic srcset (unoptimized: true),
    // so the smaller mobile source is served by hand via <picture><source>.
    <picture>
      <source media="(max-width: 639px)" srcSet="/images/profile-hero-sm.avif" type="image/avif" />
      <Image
        src={src}
        alt={alt}
        width={800}
        height={800}
        className="h-full w-full object-cover"
        // No `priority`/`preload` prop. Under `unoptimized` static export it
        // does not emit fetchpriority on the <img> (verified in /out), and
        // what it does emit is <link rel="preload" as="image"> for this
        // desktop src with no media scope: a phone then downloads the desktop
        // portrait from the preload and the small one from <source>. The
        // <img> is in the server HTML, so the preload scanner finds it
        // unaided; the two attributes below are what put it first in line.
        fetchPriority="high"
        loading="eager"
        sizes="(max-width: 639px) 208px, (max-width: 767px) 272px, 352px"
      />
    </picture>
  );
}
