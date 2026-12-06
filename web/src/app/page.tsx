import { GlassNav } from "@/components/GlassNav";
import { ScrollProgress } from "@/components/ScrollProgress";
import { Faq } from "@/components/sections/Faq";
import { Features } from "@/components/sections/Features";
import { FinalCta } from "@/components/sections/FinalCta";
import { Footer } from "@/components/sections/Footer";
import { Hero } from "@/components/sections/Hero";
import { PinnedStory } from "@/components/sections/PinnedStory";
import { Pricing } from "@/components/sections/Pricing";

export default function HomePage() {
  return (
    <div className="relative overflow-x-hidden">
      <ScrollProgress />
      <GlassNav />
      <main>
        <Hero />
        <PinnedStory />
        <Features />
        <Pricing />
        <Faq />
        <FinalCta />
      </main>
      <Footer />
    </div>
  );
}
