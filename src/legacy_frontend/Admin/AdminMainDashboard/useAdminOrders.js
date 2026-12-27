import { useEffect, useState } from "react";
import { isAuthenticated } from "../../auth";
import { getListOfOrdersAggregated, getSearchOrder } from "../apiAdmin";
import { orderTotals } from "../adminOrders.mjs";

export default function useAdminOrders({ status, revision, start = "all", end = "all" }) {
	const { user, token } = isAuthenticated();
	const userId = user?._id;
	const [page, setPage] = useState({ current: 1, pageSize: 30 });
	const [query, setQuery] = useState("");
	const [result, setResult] = useState({ orders: [] });
	const [loading, setLoading] = useState(true);
	const [error, setError] = useState("");
	const [retry, setRetry] = useState(0);

	// Search returns all matches. Changing search pages should never replace
	// those matches with the unfiltered, date-based order history.
	const current = query ? 1 : page.current;
	const pageSize = query ? 0 : page.pageSize;
	useEffect(() => {
		let active = true;
		setLoading(true);
		setError("");
		async function load() {
			try {
				const response = query
					? { orders: await getSearchOrder(token, query, userId) }
					: await getListOfOrdersAggregated(token, current, pageSize, start, end, status, userId);
				if (!active) return;
				if (current > 1 && !response.orders.length) {
					setPage((old) => ({ ...old, current: Math.max(1, response.totalPages || 1) }));
				}
				setResult(response);
			} catch (err) {
				if (!active) return;
				setResult({ orders: [] });
				setError(err.message || "Unable to load orders.");
			} finally {
				if (active) setLoading(false);
			}
		}
		load();
		return () => { active = false; };
	}, [token, userId, current, pageSize, start, end, status, query, revision, retry]);

	const totals = orderTotals(result);
	return {
		...totals,
		data: result.orders,
		loading,
		error,
		query,
		refresh: () => setRetry((n) => n + 1),
		pagination: { ...page, total: totals.totalOrders },
		handleTableChange: ({ current, pageSize }) => setPage({ current, pageSize }),
		handleSearch: (value) => {
			setPage((old) => ({ ...old, current: 1 }));
			setQuery(value.trim());
		},
	};
}
