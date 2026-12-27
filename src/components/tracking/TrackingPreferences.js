"use client";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import {
	getStoredTrackingConsent,
	getTrackingConsent,
	hasGlobalPrivacyControl,
	setTrackingConsent,
	subscribeTrackingConsent,
	subscribeTrackingPreferences,
} from "@/lib/tracking-consent";
import styles from "./TrackingPreferences.module.css";

export default function TrackingPreferences() {
	const [choice, setChoice] = useState(undefined);
	const [preferences, setPreferences] = useState({ analytics: false, marketing: false });
	const [globalPrivacy, setGlobalPrivacy] = useState(false);
	const dialog = useRef(null);

	function showPreferences() {
		setPreferences(getTrackingConsent());
		if (dialog.current && !dialog.current.open) dialog.current.showModal();
	}

	useEffect(() => {
		const update = () => {
			setChoice(getStoredTrackingConsent());
			setGlobalPrivacy(hasGlobalPrivacyControl());
		};
		update();
		const unsubscribe = subscribeTrackingConsent(update);
		const unsubscribePreferences = subscribeTrackingPreferences(showPreferences);
		return () => {
			unsubscribe();
			unsubscribePreferences();
		};
	}, []);

	function save(options) {
		setTrackingConsent(options);
		dialog.current?.close();
	}

	return (
		<>
			{choice === null && (
				<aside className={styles.banner} aria-label='Cookie choices'>
					<div>
						<strong>Cookie choices</strong>
						<p>We use essential cookies to run the shop. You can choose to allow analytics or marketing cookies. <Link href='/cookie-policy'>Cookie policy</Link></p>
					</div>
					<div className={styles.actions}>
						<button type='button' onClick={() => save({})}>Essential only</button>
						<button type='button' onClick={showPreferences}>Choose settings</button>
						<button type='button' className={styles.primary} onClick={() => save({ analytics: true, marketing: true })}>
							{globalPrivacy ? "Allow analytics" : "Allow all"}
						</button>
					</div>
				</aside>
			)}
			<dialog className={styles.dialog} ref={dialog} aria-labelledby='serene-cookie-settings-title'>
				<h2 id='serene-cookie-settings-title'>Cookie settings</h2>
				<p>Change these choices any time. Essential cookies keep your cart and checkout working.</p>
				<label>
					<input type='checkbox' checked={preferences.analytics}
						onChange={(event) => setPreferences({ ...preferences, analytics: event.target.checked })} />
					<span><strong>Analytics</strong> Help us understand how people use the shop.</span>
				</label>
				<label>
					<input type='checkbox' checked={preferences.marketing && !globalPrivacy} disabled={globalPrivacy}
						onChange={(event) => setPreferences({ ...preferences, marketing: event.target.checked })} />
					<span><strong>Marketing</strong> {globalPrivacy ? "Your browser's Global Privacy Control signal has turned off marketing." : "Measure ads and show relevant promotions. With analytics also enabled, Google can match ad clicks to purchases."}</span>
				</label>
				<div className={styles.actions}>
					<button type='button' onClick={() => dialog.current?.close()}>Cancel</button>
					<button type='button' className={styles.primary} onClick={() => save(preferences)}>Save settings</button>
				</div>
			</dialog>
		</>
	);
}
