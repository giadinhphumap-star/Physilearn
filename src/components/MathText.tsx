import React from 'react';
import katex from 'katex';

interface MathFormulaProps {
  latex: string;
  displayMode?: boolean;
  className?: string;
}

export const MathFormula: React.FC<MathFormulaProps> = ({ latex, displayMode = false, className = '' }) => {
  const html = React.useMemo(() => {
    try {
      return katex.renderToString(latex, {
        displayMode,
        throwOnError: false,
        strict: false,
      });
    } catch {
      return latex;
    }
  }, [latex, displayMode]);

  return (
    <span
      className={`${displayMode ? 'block my-2 overflow-x-auto' : 'inline-block align-middle'} ${className}`}
      dangerouslySetInnerHTML={{ __html: html }}
    />
  );
};

// Safely renders Markdown headings, bold, lists, and inline/block LaTeX ($...$, $$...$$)
export const RichPhysicsText: React.FC<{ content: string; className?: string }> = ({ content, className = '' }) => {
  if (!content) return null;

  const lines = content.split('\n');
  const elements: React.ReactNode[] = [];
  let inBlockMath = false;
  let blockMathLines: string[] = [];

  const renderInline = (line: string, keyPrefix: string) => {
    // Split by $$...$$ or $...$
    const parts = line.split(/(\$\$[^$]+\$\$|\$[^$\n]+\$)/g);
    return parts.map((part, idx) => {
      if (part.startsWith('$$') && part.endsWith('$$') && part.length > 4) {
        return <MathFormula key={`${keyPrefix}-m-${idx}`} latex={part.slice(2, -2).trim()} displayMode />;
      }
      if (part.startsWith('$') && part.endsWith('$') && part.length > 2) {
        return <MathFormula key={`${keyPrefix}-i-${idx}`} latex={part.slice(1, -1).trim()} displayMode={false} />;
      }
      // Handle **bold**
      const boldParts = part.split(/(\*\*[^*]+\*\*)/g);
      return boldParts.map((bp, bIdx) => {
        if (bp.startsWith('**') && bp.endsWith('**') && bp.length > 4) {
          return (
            <strong key={`${keyPrefix}-b-${idx}-${bIdx}`} className="font-semibold text-[#123B64] dark:text-sky-200">
              {bp.slice(2, -2)}
            </strong>
          );
        }
        return <React.Fragment key={`${keyPrefix}-t-${idx}-${bIdx}`}>{bp}</React.Fragment>;
      });
    });
  };

  lines.forEach((rawLine, idx) => {
    const trimmed = rawLine.trim();
    if (trimmed === '$$') {
      if (inBlockMath) {
        elements.push(<MathFormula key={`bm-${idx}`} latex={blockMathLines.join('\n')} displayMode />);
        blockMathLines = [];
        inBlockMath = false;
      } else {
        inBlockMath = true;
      }
      return;
    }
    if (inBlockMath) {
      blockMathLines.push(rawLine);
      return;
    }

    if (trimmed.startsWith('### ')) {
      elements.push(
        <h4 key={`h3-${idx}`} className="text-base font-bold text-[#123B64] dark:text-sky-300 mt-4 mb-1.5">
          {renderInline(trimmed.slice(4), `h3-${idx}`)}
        </h4>
      );
    } else if (trimmed.startsWith('## ')) {
      elements.push(
        <h3 key={`h2-${idx}`} className="text-lg font-bold text-[#0878D1] dark:text-cyan-300 mt-5 mb-2">
          {renderInline(trimmed.slice(3), `h2-${idx}`)}
        </h3>
      );
    } else if (trimmed.startsWith('# ')) {
      elements.push(
        <h2 key={`h1-${idx}`} className="text-xl font-bold text-[#123B64] dark:text-white mt-5 mb-2">
          {renderInline(trimmed.slice(2), `h1-${idx}`)}
        </h2>
      );
    } else if (trimmed.startsWith('- ') || trimmed.startsWith('* ')) {
      elements.push(
        <div key={`li-${idx}`} className="flex items-start gap-2 pl-2 my-1">
          <span className="text-[#0878D1] dark:text-cyan-400 mt-1.5 w-1.5 h-1.5 rounded-full bg-current shrink-0" />
          <div className="flex-1 leading-relaxed">{renderInline(trimmed.slice(2), `li-${idx}`)}</div>
        </div>
      );
    } else if (trimmed === '') {
      elements.push(<div key={`sp-${idx}`} className="h-2" />);
    } else {
      elements.push(
        <p key={`p-${idx}`} className="leading-relaxed my-1">
          {renderInline(rawLine, `p-${idx}`)}
        </p>
      );
    }
  });

  if (inBlockMath && blockMathLines.length > 0) {
    elements.push(<MathFormula key="bm-end" latex={blockMathLines.join('\n')} displayMode />);
  }

  return <div className={`text-sm md:text-[15px] text-[#172B45] dark:text-slate-200 ${className}`}>{elements}</div>;
};
