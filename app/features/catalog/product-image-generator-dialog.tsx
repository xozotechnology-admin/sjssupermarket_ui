"use client";

/* eslint-disable @next/next/no-img-element */
import { useState } from "react";
import { Check, LoaderCircle, Sparkles, Upload, X } from "lucide-react";
import { catalogApi } from "./catalog-api";
import type { GeneratedProductImage, Product } from "./types";

const MODELS = [
  { id: "@cf/black-forest-labs/flux-2-klein-9b", name: "FLUX.2 Klein 9B", description: "Higher image quality with fast 4-step generation; supports reference-image editing." },
  { id: "@cf/black-forest-labs/flux-2-klein-4b", name: "FLUX.2 Klein 4B", description: "Ultra-fast generation for quick previews; supports reference-image editing." },
  { id: "@cf/black-forest-labs/flux-2-dev", name: "FLUX.2 Dev", description: "Detailed, realistic images with multi-reference support and adjustable steps." },
  { id: "@cf/leonardo/lucid-origin", name: "Leonardo Lucid Origin", description: "Strong prompt following, accurate text rendering, and flexible visual direction." },
  { id: "@cf/leonardo/phoenix-1.0", name: "Leonardo Phoenix 1.0", description: "Strong prompt adherence and coherent text in generated images." },
] as const;

function imageFile(image: GeneratedProductImage, product: Product) {
  const binary = atob(image.image_base64);
  const bytes = Uint8Array.from(binary, (character) => character.charCodeAt(0));
  const extension = image.mime_type === "image/png" ? "png" : image.mime_type === "image/webp" ? "webp" : "jpg";
  return new File([bytes], `${product.canonical_slug}-ai-generated.${extension}`, { type: image.mime_type });
}

export default function ProductImageGeneratorDialog({
  product,
  onClose,
  onSaved,
}: {
  product: Product;
  onClose: () => void;
  onSaved: (product: Product) => void;
}) {
  const [modelId, setModelId] = useState<string>(MODELS[0].id);
  const [generated, setGenerated] = useState<GeneratedProductImage | null>(null);
  const [generating, setGenerating] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState("");
  const selectedModel = MODELS.find((model) => model.id === modelId) ?? MODELS[0];

  const generate = async () => {
    if (generating || saving) return;
    setGenerating(true);
    setError("");
    setSaved(false);
    try {
      setGenerated(await catalogApi.generateProductImage(product.id, modelId));
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Image generation failed.");
    } finally {
      setGenerating(false);
    }
  };

  const save = async () => {
    if (!generated || saving || saved) return;
    setSaving(true);
    setError("");
    try {
      const updated = await catalogApi.uploadProductImage(product.id, imageFile(generated, product));
      onSaved(updated);
      setSaved(true);
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "Could not save the generated image.");
    } finally {
      setSaving(false);
    }
  };

  return (
    <div className="variant-modal-backdrop product-image-dialog-backdrop" onMouseDown={(event) => { if (event.target === event.currentTarget && !generating && !saving) onClose(); }}>
      <section className="variant-modal product-image-dialog" role="dialog" aria-modal="true" aria-labelledby="product-image-dialog-title">
        <header>
          <div>
            <h2 id="product-image-dialog-title">Generate product image</h2>
            <small>{product.name}</small>
          </div>
          <button type="button" aria-label="Close image generator" onClick={onClose} disabled={generating || saving}><X size={19} /></button>
        </header>

        <div className="product-image-dialog-body">
          <label htmlFor="product-image-model">Generation model</label>
          <select id="product-image-model" value={modelId} onChange={(event) => { setModelId(event.target.value); setGenerated(null); setSaved(false); }} disabled={generating || saving}>
            {MODELS.map((model) => <option key={model.id} value={model.id}>{model.name}</option>)}
          </select>
          <p className="product-image-model-description">{selectedModel.description}</p>

          <div className={`product-image-dialog-preview ${generated ? "has-image" : ""}`}>
            {generated ? (
              <img src={`data:${generated.mime_type};base64,${generated.image_base64}`} alt={`Generated preview for ${product.name}`} />
            ) : (
              <div><Sparkles size={25} /><span>Your generated image preview will appear here.</span></div>
            )}
            {generating && <div className="product-image-generating"><LoaderCircle className="image-spinner" size={23} /><span>Generating image…</span></div>}
          </div>

          {error && <div className="image-generator-notice error" role="alert">{error}</div>}
          {saved && <div className="image-generator-notice success" role="status"><Check size={16} /> Image saved to this product and uploaded to R2.</div>}
        </div>

        <footer>
          <button className="secondary-button" type="button" onClick={onClose} disabled={generating || saving}>Close</button>
          <button className="primary-button" type="button" onClick={() => void generate()} disabled={generating || saving}>
            {generating ? <><LoaderCircle className="image-spinner" size={15} /> Generating…</> : <><Sparkles size={15} /> {generated ? "Regenerate" : "Generate image"}</>}
          </button>
          {generated && <button className="primary-button product-image-save-button" type="button" onClick={() => void save()} disabled={saving || saved}>
            {saving ? <><LoaderCircle className="image-spinner" size={15} /> Saving…</> : saved ? <><Check size={15} /> Saved</> : <><Upload size={15} /> Save image</>}
          </button>}
        </footer>
      </section>
    </div>
  );
}
