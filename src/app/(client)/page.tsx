import ProductList from "@/components/client/ProductList";
import Image from "next/image";
import { Truck, ShieldCheck, RotateCcw, Headset } from "lucide-react";

const Homepage = async ({
  searchParams,
}: {
  searchParams: Promise<{ category: string }>;
}) => {
  const category = (await searchParams).category;
  return (
    <div className="space-y-12 py-6">
      
      {/* HERO BANNER SECTION */}
      <div className="relative rounded-2xl overflow-hidden shadow-xl border border-slate-100 group">
        <div className="relative aspect-[3/1] w-full">
          <Image 
            src="/featured.png" 
            alt="Featured Product" 
            fill 
            priority
            className="object-cover group-hover:scale-[1.01] transition-transform duration-700 ease-out" 
          />
          {/* Subtle Overlay Gradient for Premium Look */}
          <div className="absolute inset-0 bg-gradient-to-t from-black/5 via-transparent to-transparent pointer-events-none" />
        </div>
      </div>

      {/* VALUE PROPOSITION / FEATURES BANNER */}
      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 p-6 bg-slate-50 border border-slate-100 rounded-2xl shadow-sm">
        <div className="flex items-center gap-3.5 p-2">
          <div className="p-3 bg-white rounded-xl border border-slate-100 shadow-sm text-slate-800">
            <Truck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sm text-slate-800">Free Shipping</h3>
            <p className="text-xs text-gray-500">On all orders over $99</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 p-2">
          <div className="p-3 bg-white rounded-xl border border-slate-100 shadow-sm text-slate-800">
            <ShieldCheck className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sm text-slate-800">Secure Checkout</h3>
            <p className="text-xs text-gray-500">100% protected payments</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 p-2">
          <div className="p-3 bg-white rounded-xl border border-slate-100 shadow-sm text-slate-800">
            <RotateCcw className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sm text-slate-800">Easy Returns</h3>
            <p className="text-xs text-gray-500">30-day return policy</p>
          </div>
        </div>

        <div className="flex items-center gap-3.5 p-2">
          <div className="p-3 bg-white rounded-xl border border-slate-100 shadow-sm text-slate-800">
            <Headset className="w-5 h-5" />
          </div>
          <div>
            <h3 className="font-semibold text-sm text-slate-800">24/7 Support</h3>
            <p className="text-xs text-gray-500">Dedicated help center</p>
          </div>
        </div>
      </div>

      {/* FEATURED PRODUCTS SECTION */}
      <div className="space-y-6">
        <div className="flex flex-col gap-1 border-l-4 border-slate-800 pl-4">
          <h2 className="text-2xl font-bold tracking-tight text-slate-900">Featured Collection</h2>
          <p className="text-sm text-gray-500">Explore our curated selection of high-quality essentials</p>
        </div>
        
        <ProductList category={category} params="homepage" />
      </div>

    </div>
  );
};

export default Homepage;
