import ProductInteraction from "@/components/client/ProductInteraction";
import { ProductType } from "@/types";
import Image from "next/image";
import { getDocument } from "@/lib/firebase";

export const generateMetadata = async ({
  params,
}: {
  params: Promise<{ id: string }>;
}) => {
  const { id } = await params;
  try {
    const product: any = await getDocument(`products/${id}`);
    if (product) {
      return {
        title: `${product.name} - RacksProp`,
        description: product.description,
      };
    }
  } catch (e) {
    console.error("Error generating metadata:", e);
  }
  return {
    title: "Product Details",
    description: "View product details on RacksProp",
  };
};

const ProductPage = async ({
  params,
  searchParams,
}: {
  params: Promise<{ id: string }>;
  searchParams: Promise<{ color: string; size: string }>;
}) => {
  const { id } = await params;
  const { size, color } = await searchParams;

  let product: ProductType | null = null;
  try {
    const data: any = await getDocument(`products/${id}`);
    if (data) {
      const { createAt, ...plainData } = data;
      product = { id, ...plainData };
    }
  } catch (err) {
    console.error("Failed to load product from Firestore", err);
  }

  if (!product) {
    return (
      <div className="text-center py-20">
        <h1 className="text-xl font-semibold">Product Not Found</h1>
        <p className="text-gray-500 mt-2">The product you are looking for does not exist or has been removed.</p>
      </div>
    );
  }

  const selectedSize = size || (product.sizes[0] as string);
  const selectedColor = color || (product.colors[0] as string);

  return (
    <div className="flex flex-col gap-4 lg:flex-row md:gap-12 mt-12">
      {/* IMAGE */}
      <div className="w-full lg:w-5/12 relative aspect-[2/3]">
        <Image
          src={product.images[selectedColor] || "/featured.png"}
          alt={product.name}
          fill
          className="object-contain rounded-md"
        />
      </div>
      {/* DETAILS */}
      <div className="w-full lg:w-7/12 flex flex-col gap-4">
        <h1 className="text-2xl font-medium">{product.name}</h1>
        <p className="text-gray-500">{product.description}</p>
        <h2 className="text-2xl font-semibold">${product.price.toFixed(2)}</h2>
        <ProductInteraction
          product={product}
          selectedSize={selectedSize}
          selectedColor={selectedColor}
        />
        {/* CARD INFO */}
        <div className="flex items-center gap-2 mt-4">
          <Image
            src="/klarna.png"
            alt="klarna"
            width={50}
            height={25}
            className="rounded-md"
          />
          <Image
            src="/cards.png"
            alt="cards"
            width={50}
            height={25}
            className="rounded-md"
          />
          <Image
            src="/stripe.png"
            alt="stripe"
            width={50}
            height={25}
            className="rounded-md"
          />
        </div>
        <p className="text-gray-500 text-xs">
          By clicking Pay Now, you agree to our{" "}
          <span className="underline hover:text-black">Terms & Conditions</span>{" "}
          and <span className="underline hover:text-black">Privacy Policy</span>
          . You authorize us to charge your selected payment method for the
          total amount shown. All sales are subject to our return and{" "}
          <span className="underline hover:text-black">Refund Policies</span>.
        </p>
      </div>
    </div>
  );
};

export default ProductPage;
