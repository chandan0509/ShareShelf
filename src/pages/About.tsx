import { useEffect, useState } from "react";
import { PublicNav } from "@/components/PublicNav";
import img1 from "@/assets/about-1.jpg";
import img2 from "@/assets/about-2.jpg";
import img3 from "@/assets/about-3.jpg";
import img4 from "@/assets/about-4.jpg";
import { Heart, Truck, Users, ShieldCheck } from "lucide-react";

const slides = [img1, img2, img3, img4];

const features = [
  { icon: Heart, title: "Easy Donations", desc: "Post surplus items in seconds." },
  { icon: Truck, title: "Volunteer Network", desc: "Trusted volunteers handle pickup & delivery." },
  { icon: Users, title: "Direct Impact", desc: "Connect items to NGOs & families in need." },
  { icon: ShieldCheck, title: "Full Transparency", desc: "Track every donation end-to-end." },
];

export default function About() {
  const [current, setCurrent] = useState(0);

  useEffect(() => {
    const t = setInterval(() => setCurrent((c) => (c + 1) % slides.length), 3000);
    return () => clearInterval(t);
  }, []);

  return (
    <div className="min-h-screen bg-background">
      <PublicNav />
      <main className="container mx-auto px-4 py-12 max-w-5xl">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl text-center mb-4">
          About <span className="text-primary">ShareShelf</span>
        </h1>
        <p className="text-center text-lg text-muted-foreground max-w-2xl mx-auto mb-10">
          A community-driven platform redistributing surplus food, clothes, and essentials to those who need them most.
        </p>

        {/* Slideshow */}
        <div className="relative w-full aspect-[16/9] overflow-hidden rounded-2xl shadow-lg mb-12 bg-muted">
          {slides.map((src, i) => (
            <img
              key={i}
              src={src}
              alt={`ShareShelf community ${i + 1}`}
              loading={i === 0 ? "eager" : "lazy"}
              width={1280}
              height={768}
              className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-1000 ${
                i === current ? "opacity-100" : "opacity-0"
              }`}
            />
          ))}
          <div className="absolute bottom-4 left-1/2 -translate-x-1/2 flex gap-2">
            {slides.map((_, i) => (
              <span
                key={i}
                className={`h-2 w-2 rounded-full transition-all ${
                  i === current ? "bg-primary w-6" : "bg-background/70"
                }`}
              />
            ))}
          </div>
        </div>

        {/* Mission */}
        <section className="rounded-xl border bg-card p-8 mb-10 shadow-sm">
          <h2 className="text-2xl font-bold mb-3">Our Mission</h2>
          <p className="text-muted-foreground leading-relaxed">
            We believe no usable item should go to waste while someone in our community goes without.
            ShareShelf bridges the gap between abundance and need by empowering donors, mobilizing volunteers,
            and uplifting beneficiaries — all through one transparent, local-first platform.
          </p>
        </section>

        {/* Features */}
        <section>
          <h2 className="text-2xl font-bold mb-6 text-center">Key Features</h2>
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="rounded-xl bg-card p-6 shadow-sm border">
                <f.icon className="h-8 w-8 text-primary mb-3" />
                <h3 className="font-semibold mb-1">{f.title}</h3>
                <p className="text-sm text-muted-foreground">{f.desc}</p>
              </div>
            ))}
          </div>
        </section>
      </main>
    </div>
  );
}
