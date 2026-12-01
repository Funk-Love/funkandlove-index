import { ArrowUpRight } from "lucide-react";
import type { LockProduct } from "@/lib/data/lock";

/** 各世界里共用的那一小块文字：字标、一句话、关键词、入口。配色跟着所在世界的 --w-* 令牌 */
export default function WorldInfo({ product }: { product: LockProduct }) {
  return (
    <div className="lk-w-info">
      <p className="lk-w-role lk-mono"><span className="lk-bars" aria-hidden />{product.role}</p>
      <p className="lk-wordmark" aria-hidden><i>Lock</i><b>{product.suffix}</b></p>
      {/* 按逗号分句：窄的时候只在两个分句之间换行，不把一个词拆成两行 */}
      <p className="lk-w-line">{product.line.split(/(?<=，)/).map((clause) => <span key={clause}>{clause}</span>)}</p>
      <ul className="lk-w-points">
        {product.points.map((point) => <li key={point}>{point}</li>)}
      </ul>
      <div className="lk-w-actions">
        <a className="lk-w-open" href={product.url} target="_blank" rel="noopener noreferrer" data-magnetic>
          <span className="lk-bars" aria-hidden />
          打开 Lock{product.suffix}
          <ArrowUpRight strokeWidth={2.4} aria-hidden />
        </a>
        <span className="lk-w-domain">{product.domain}</span>
        {product.status && <span className="lk-w-tag">{product.status}</span>}
      </div>
      {product.soon && <p className="lk-w-soon"><span>soon</span>{product.soon} 即将推出</p>}
      {product.note && <p className="lk-w-soon">{product.note}</p>}
    </div>
  );
}
