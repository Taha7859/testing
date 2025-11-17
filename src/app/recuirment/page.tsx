"use client";

import { ArrowRight } from "lucide-react";
import { useSearchParams } from "next/navigation";
import React, { useState, useEffect } from "react";

export default function RequirementForm() {
  const searchParams = useSearchParams();
  const productId = searchParams.get("productId");

  const [product, setProduct] = useState<any>(null);
  const [loading, setLoading] = useState(true);

  const [userName, setUserName] = useState("");
  const [userEmail, setUserEmail] = useState("");
  const [requirement, setRequirement] = useState("");
  const [additional, setAdditional] = useState("");
  const [file, setFile] = useState<File | null>(null);

  useEffect(() => {
    const loadData = async () => {
      if (!productId) return;
      const res = await fetch(`/api/products/${productId}`);
      const data = await res.json();
      setProduct(data);
      setLoading(false);
    };
    loadData();
  }, [productId]);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    if (!product) return;

    const formData = new FormData();
    formData.append("productId", productId || "");
    formData.append("productTitle", product.title);
    formData.append("productPrice", product.price.toString());
    formData.append("userName", userName);
    formData.append("userEmail", userEmail);
    formData.append("requirement", requirement);
    formData.append("additional", additional);
    if (file) formData.append("file", file);

    try {
      // 1️⃣ Save request & trigger checkout in one API
      const res = await fetch("/api/checkout", {
        method: "POST",
        body: formData,
      });

      const data = await res.json();

      if (data.success && data.checkoutUrl) {
        window.location.href = data.checkoutUrl; // redirect to Stripe
      } else {
        alert(data.message || "Something went wrong!");
      }
    } catch (err) {
      console.error(err);
      alert("Failed to submit request.");
    }
  };

  if (loading) return <div className="pt-40 text-center">Loading…</div>;

  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-100 px-4 lg:mt-10 py-10 sm:py-16 md:py-20 pt-[120px]">
      <div className="w-full max-w-2xl p-6 sm:p-8 bg-white rounded-2xl shadow-lg">
        <h1 className="text-3xl font-bold mb-2 text-center text-gray-900">
          Request Custom Package
        </h1>
        <p className="text-gray-600 mb-6 text-center text-sm sm:text-base">
          Please provide your details and requirements for <strong>{product.title}</strong>
        </p>
        <p className="text-center text-gray-600 mb-6 text-lg font-semibold">
          Price: ${product.price}
        </p>

        <form onSubmit={handleSubmit} className="space-y-6">
          {/* Name & Email */}
          <div className="space-y-4">
            <input
              type="text"
              required
              placeholder="Your Name"
              value={userName}
              onChange={(e) => setUserName(e.target.value)}
              className="w-full border border-gray-300 rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-black/30"
            />
            <input
              type="email"
              required
              placeholder="Your Email"
              value={userEmail}
              onChange={(e) => setUserEmail(e.target.value)}
              className="w-full border border-gray-300 rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-black/30"
            />
          </div>

          {/* Requirement */}
          <div>
            <label className="block font-semibold text-lg mb-2 text-gray-800">
              Requirement in detail
            </label>
            <textarea
              required
              value={requirement}
              onChange={(e) => setRequirement(e.target.value)}
              rows={4}
              placeholder="Explain your requirements (color, theme, style etc.)"
              className="w-full border border-gray-300 rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-black/30"
            />
          </div>

          {/* Additional */}
          <div>
            <label className="block font-semibold text-lg mb-2 text-gray-800">
              Additional notes
            </label>
            <textarea
              value={additional}
              onChange={(e) => setAdditional(e.target.value)}
              rows={3}
              placeholder="Optional"
              className="w-full border border-gray-300 rounded-md p-3 focus:outline-none focus:ring-2 focus:ring-black/30"
            />
          </div>

          {/* File Upload */}
          <div>
            <label className="block font-semibold text-lg mb-2 text-gray-800">
              Upload reference
            </label>
            <input
              type="file"
              onChange={(e) => setFile(e.target.files?.[0] || null)}
              className="block w-full border border-gray-300 p-2 rounded-md focus:outline-none focus:ring-2 focus:ring-black/30"
            />
            {file && (
              <p className="mt-2 text-sm text-gray-600">Selected file: {file.name}</p>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            className="group relative flex items-center justify-center font-semibold text-sm sm:text-base
                       bg-black text-white shadow hover:bg-black/90 h-11 sm:h-12 px-6 w-full rounded-full
                       transition-all duration-300 ease-out hover:ring-2 hover:ring-black hover:ring-offset-2"
          >
            <span className="absolute right-0 -mt-12 h-32 w-8 translate-x-12 rotate-12 bg-white opacity-10 transition-all duration-1000 ease-out group-hover:-translate-x-40"></span>
            <span>Submit & Pay</span>
            <div className="ml-3 bg-white rounded-full h-6 w-6 flex justify-center items-center">
              <ArrowRight className="text-black h-4" />
            </div>
          </button>

          <p className="text-center text-sm text-gray-500 mt-4">
            We’ll review your requirements and get back within 24 hours with a
            custom proposal.
          </p>
        </form>
      </div>
    </div>
  );
}
