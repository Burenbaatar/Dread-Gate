"use client";

import { useProgress } from "@/lib/progress";
import { RESUME } from "./follow";
import s from "./reader.module.css";

/** "Унших", and for someone who has been here, the way back to their paragraph. */
export function Actions({ id }: { id: string }) {
  const x = useProgress().items[id];
  return (
    <div className={s.acts}>
      <a className="cta" href={x ? RESUME : "#unshih"}>
        {x ? `Үргэлжлүүлэх${x.where && `, ${x.where}`}` : "Унших"}
      </a>
      {x && (
        <a className="quiet" href="#unshih">
          Эхнээс нь
        </a>
      )}
    </div>
  );
}
