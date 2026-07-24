"use client";

import React, { useState, useRef, useEffect } from "react";
import {
  simplify,
  type SimplificationResult,
} from "@/lib/boolean-engine";

const EXAMPLES = [
  "x'(yz'+xy)' + xyz + z'y(x+x'y')'",
  "A ⊕ B",
  "A ^ B ⊙ C",
  "AB + AB'",
  "A'B'C' + A'BC' + ABC'",
  "(A+B)(A+B')",
  "xy + x'z + yz",
];

export default function BooleanSimplifier() {
  const [inputText, setInputText] = useState("");
  const [result, setResult] = useState<SimplificationResult | null>(null);
  const [error, setError] = useState("");
  const [showTruthTable, setShowTruthTable] = useState(false);
  const [isProcessing, setIsProcessing] = useState(false);
  const [visibleSteps, setVisibleSteps] = useState(0);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Animate steps appearing one by one
  useEffect(() => {
    if (!result) {
      setVisibleSteps(0);
      return;
    }
    if (visibleSteps >= result.steps.length) return;

    const timer = setTimeout(() => {
      setVisibleSteps((prev) => prev + 1);
    }, 350);

    return () => clearTimeout(timer);
  }, [result, visibleSteps]);

  const handleSolve = () => {
    if (!inputText.trim()) return;
    setError("");
    setResult(null);
    setShowTruthTable(false);
    setVisibleSteps(0);

    try {
      const res = simplify(inputText.trim());
      setResult(res);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(`Parse error: ${message}`);
    }
  };

  const handleImageUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setIsProcessing(true);
    setError("");
    setResult(null);
    setVisibleSteps(0);

    try {
      const Tesseract = (await import("tesseract.js")).default;
      const { data } = await Tesseract.recognize(file, "eng");
      const extracted = data.text.trim();
      if (!extracted) {
        setError("Could not extract text from the image. Try a clearer photo.");
        return;
      }
      setInputText(extracted);
      try {
        const res = simplify(extracted);
        setResult(res);
      } catch (err: unknown) {
        const message = err instanceof Error ? err.message : "Unknown error";
        setError(`Extracted "${extracted}" but got parse error: ${message}`);
      }
    } catch {
      setError("Failed to process image. Please try again.");
    } finally {
      setIsProcessing(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleExample = (expr: string) => {
    setInputText(expr);
    setError("");
    setResult(null);
    setShowTruthTable(false);
    setVisibleSteps(0);
    try {
      const res = simplify(expr);
      setResult(res);
    } catch (err: unknown) {
      const message = err instanceof Error ? err.message : "Unknown error";
      setError(`Parse error: ${message}`);
    }
  };

  return (
    <>
      <div className="ambient-glow" />

      <div className="app-container">
        {/* Header */}
        <header className="header">
          <div className="header-badge">
            <span className="header-badge-dot" />
            Boolean Algebra Engine
          </div>
          <h1>Simplify Boolean Equations</h1>
          <p>Enter any boolean expression using standard notation — see every simplification step.</p>
        </header>

        {/* Input Card */}
        <div className="card">
          <div className="input-section">
            <div className="section-label">
              <span className="section-label-icon">⌨</span>
              Enter Expression
            </div>

            <input
              id="equation-input"
              type="text"
              className="equation-input"
              placeholder="e.g.  x'(yz'+xy)' + xyz"
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && handleSolve()}
              autoComplete="off"
              spellCheck={false}
            />

            <div className="actions-row">
              <button
                id="btn-simplify"
                className="btn-solve"
                onClick={handleSolve}
                disabled={!inputText.trim() || isProcessing}
              >
                Simplify →
              </button>
              <button
                id="btn-upload"
                className="btn-upload"
                onClick={() => fileInputRef.current?.click()}
                disabled={isProcessing}
              >
                📷 Upload Image
              </button>
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                onChange={handleImageUpload}
                style={{ display: "none" }}
              />
            </div>

            {isProcessing && (
              <div className="processing-bar">
                <span className="spinner-small" />
                Processing image with OCR...
              </div>
            )}

            {error && (
              <div className="error-banner">
                <span>⚠</span>
                {error}
              </div>
            )}
          </div>

          {/* Syntax Help */}
          <div className="syntax-bar">
            <div className="syntax-chip">NOT → <code>x&apos;</code></div>
            <div className="syntax-chip">AND → <code>xy</code></div>
            <div className="syntax-chip">OR → <code>x + y</code></div>
            <div className="syntax-chip">XOR → <code>x ^ y</code></div>
            <div className="syntax-chip">XNOR → <code>x XNOR y</code></div>
            <div className="syntax-chip">Group → <code>(x+y)&apos;</code></div>
          </div>
        </div>

        {/* Examples */}
        <div className="card">
          <div className="examples-section">
            <div className="examples-title">Try an example</div>
            <div className="examples-grid">
              {EXAMPLES.map((ex, i) => (
                <button key={i} className="example-chip" onClick={() => handleExample(ex)}>
                  {ex}
                </button>
              ))}
            </div>
          </div>
        </div>

        {/* Results */}
        {result && (
          <>
            {/* Derivation Card — textbook style */}
            <div className="card">
              <div className="results-section">
                <div className="section-label">
                  <span className="section-label-icon">✦</span>
                  Step-by-Step Solution
                </div>

                <div className="derivation">
                  {result.steps.map((step, i) => {
                    const isVisible = i < visibleSteps;
                    const isLast = i === result.steps.length - 1;
                    const isMinterms = step.law === "Minterms";
                    const isFirst = i === 0;
                    const varList = result.variables.join(",");
                    const fLabel = `F(${varList})`;

                    // Skip minterms line in derivation
                    if (isMinterms) {
                      return (
                        <div
                          key={i}
                          className={`derivation-minterms ${isVisible ? "step-visible" : "step-hidden"}`}
                        >
                          <span className="minterms-label">Minterms:</span>
                          <span className="minterms-value">{step.expression}</span>
                          {step.detail && <span className="minterms-detail">— {step.detail}</span>}
                        </div>
                      );
                    }

                    return (
                      <div
                        key={i}
                        className={`derivation-line ${isVisible ? "step-visible" : "step-hidden"} ${isFirst ? "derivation-line-first" : ""}`}
                      >
                        <div className="derivation-left">
                          <span className="derivation-f">{fLabel}</span>
                          <span className="derivation-eq">=</span>
                          <span className={`derivation-expr ${isLast ? "derivation-expr-final" : ""}`}>
                            {step.expression}
                          </span>
                        </div>
                        {!isFirst && (
                          <span className="derivation-law">{step.law}</span>
                        )}
                      </div>
                    );
                  })}
                </div>

                {/* Final answer highlight */}
                <div className={`final-answer ${visibleSteps >= result.steps.length ? "step-visible" : "step-hidden"}`}>
                  <div className="final-answer-label">∴ Simplified Result</div>
                  <div className="final-answer-expr">
                    F({result.variables.join(",")}) = {result.simplified}
                  </div>
                </div>
              </div>
            </div>

            {/* Truth Table Card */}
            {result.variables.length <= 6 && (
              <div className="card">
                <div className="results-section">
                  <button
                    className="truth-table-toggle"
                    onClick={() => setShowTruthTable(!showTruthTable)}
                  >
                    {showTruthTable ? "▾" : "▸"} Truth Table ({result.truthTable.length} rows)
                  </button>

                  {showTruthTable && (
                    <div className="truth-table-wrapper">
                      <table className="truth-table">
                        <thead>
                          <tr>
                            {result.variables.map((v) => (
                              <th key={v}>{v}</th>
                            ))}
                            <th>F</th>
                          </tr>
                        </thead>
                        <tbody>
                          {result.truthTable.map((row, i) => (
                            <tr key={i}>
                              {result.variables.map((v) => (
                                <td key={v} className={row.assignment[v] === 1 ? "val-1" : "val-0"}>
                                  {row.assignment[v]}
                                </td>
                              ))}
                              <td className={`result-col ${row.result === 1 ? "val-1" : "val-0"}`}>
                                {row.result}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            )}
          </>
        )}

        <footer style={{
          textAlign: "center",
          marginTop: "4rem",
          color: "var(--text-muted)",
          fontSize: "0.85rem",
          fontStyle: "italic",
          paddingBottom: "2rem"
        }}>
          What frustration does to Subrajit?
        </footer>
      </div>
    </>
  );
}
