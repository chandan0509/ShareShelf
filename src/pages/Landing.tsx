import { Link } from "react-router-dom";
import { Button } from "@/components/ui/button";
import { Heart, Users, Truck, ShieldCheck } from "lucide-react";

const features = [
  { icon: Heart, title: "Donate Easily", desc: "Post surplus food, clothes, and essentials in seconds." },
  { icon: Truck, title: "Volunteer Pickup", desc: "Volunteers accept, pick up, and deliver donations." },
  { icon: Users, title: "Reach Beneficiaries", desc: "NGOs and individuals request and receive items." },
  { icon: ShieldCheck, title: "Full Transparency", desc: "Track every donation from posting to confirmed delivery." },
];

export default function Landing() {
  return (
    <div className="min-h-screen">
      {/* Nav */}
      <header className="border-b bg-card/80 backdrop-blur-sm sticky top-0 z-50">
        <div className="container mx-auto flex h-16 items-center justify-between px-4">
          <span className="text-xl font-bold text-primary">📦 ShareShelf</span>
          <div className="flex gap-2">
            <Button variant="ghost" asChild><Link to="/auth">Log in</Link></Button>
            <Button asChild><Link to="/auth?tab=register">Get Started</Link></Button>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="container mx-auto px-4 py-24 text-center">
        <h1 className="text-4xl font-extrabold tracking-tight sm:text-5xl lg:text-6xl">
          Share What You Can,<br />
          <span className="text-primary">Shelf What Others Need</span>
        </h1>
        <p className="mx-auto mt-6 max-w-2xl text-lg text-muted-foreground">
          A community-driven platform connecting donors, volunteers, and beneficiaries to redistribute surplus food, clothes, and essential items.
        </p>
        <div className="mt-10 flex justify-center gap-4">
          <Button size="lg" asChild><Link to="/auth?tab=register">Start Donating</Link></Button>
          <Button size="lg" variant="outline" asChild><Link to="/auth?tab=register">Volunteer Now</Link></Button>
        </div>
      </section>

      {/* Features */}
      <section className="bg-muted/50 py-20">
        <div className="container mx-auto px-4">
          <h2 className="text-center text-3xl font-bold mb-12">How It Works</h2>
          <div className="grid gap-8 md:grid-cols-2 lg:grid-cols-4">
            {features.map((f) => (
              <div key={f.title} className="rounded-xl bg-card p-6 shadow-sm border">
                <f.icon className="h-10 w-10 text-primary mb-4" />
                <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
                <p className="text-muted-foreground text-sm">{f.desc}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Footer */}
      <footer className="border-t py-8 text-center text-sm text-muted-foreground">
        <p>© 2026 ShareShelf. Built for communities, by communities.</p>
      </footer>
    </div>
  );
}
