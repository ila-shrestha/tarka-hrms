import { ArrowUpRight, Leaf } from "lucide-react";
import { Skeleton } from "../../components/ui/skeleton";
import type { LeaveBalance } from "./types";

interface LeaveBalancesProps {
  balances: LeaveBalance[];
  loading: boolean;
}

function displayDays(value: number | null) {
  return value === null ? "—" : `${value} ${value === 1 ? "day" : "days"}`;
}

export default function LeaveBalances({ balances, loading }: LeaveBalancesProps) {
  return (
    <section className="leave-balances" aria-labelledby="leave-balances-title">
      <div className="leave-section-heading">
        <div>
          <span className="leave-eyebrow">TIME OFF</span>
          <h2 id="leave-balances-title">Your leave balance</h2>
        </div>
        <ArrowUpRight size={19} aria-hidden="true" />
      </div>
      {loading ? (
        <div className="leave-balance-loading" aria-label="Loading leave balances">
          {[0, 1, 2].map((item) => <Skeleton className="leave-balance-skeleton" key={item} />)}
        </div>
      ) : balances.length === 0 ? (
        <div className="leave-balance-empty"><Leaf size={18} /> Balance details will appear when the leave service is connected.</div>
      ) : (
        <div className="leave-balance-list">
          {balances.map((balance, index) => {
            const progress = balance.allocatedDays && balance.usedDays !== null
              ? Math.min(100, Math.max(0, (balance.usedDays / balance.allocatedDays) * 100))
              : null;
            return (
              <article className={`leave-balance-item leave-balance-tone-${index % 3}`} key={balance.leaveTypeId}>
                <div className="leave-balance-topline">
                  <span className="leave-balance-mark"><Leaf size={15} /></span>
                  <h3>{balance.leaveTypeName}</h3>
                  <strong>{displayDays(balance.remainingDays)}</strong>
                </div>
                {progress !== null && (
                  <div
                    className="leave-balance-progress"
                    role="progressbar"
                    aria-label={`${balance.leaveTypeName} used`}
                    aria-valuemin={0}
                    aria-valuemax={100}
                    aria-valuenow={Math.round(progress)}
                  >
                    <span style={{ width: `${progress}%` }} />
                  </div>
                )}
                <div className="leave-balance-meta">
                  <span>{displayDays(balance.usedDays)} used</span>
                  <span>{balance.allocatedDays === null ? "Allocation unavailable" : `${displayDays(balance.allocatedDays)} total`}</span>
                  {balance.pendingRequests !== null && <span>{balance.pendingRequests} pending</span>}
                </div>
              </article>
            );
          })}
        </div>
      )}
    </section>
  );
}
