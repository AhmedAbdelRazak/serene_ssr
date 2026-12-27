/** @format */

import React from "react";
import styled from "styled-components";
import { Helmet } from "react-helmet-async";
import { useLegacySeoEnabled } from "../bootstrap/legacySeo";
import { openTrackingPreferences } from "@/lib/tracking-consent";

const CookiePolicy = () => {
	const legacySeoEnabled = useLegacySeoEnabled();

	return (
		<CookiePolicyWrapper>
			{legacySeoEnabled ? <Helmet>
				<title>Cookie Policy | Serene Jannat</title>
				<meta
					name='description'
					content='Learn how Serene Jannat uses cookies and tracking technologies to improve your browsing experience.'
				/>
				<meta
					name='keywords'
					content='Cookie Policy, cookies, tracking technologies, Serene Jannat'
				/>
				<meta property='og:title' content='Cookie Policy | Serene Jannat' />
				<meta
					property='og:description'
					content='Learn how Serene Jannat uses cookies and tracking technologies to improve your browsing experience.'
				/>
				<meta property='og:url' content='https://serenejannat.com/cookie-policy' />
				<meta property='og:type' content='website' />
				<link rel='canonical' href='https://serenejannat.com/cookie-policy' />
			</Helmet> : null}
			<div className='container'>
				<h1>Cookie Policy</h1>
				<CookieSettingsButton type='button' onClick={openTrackingPreferences}>
					Change cookie settings
				</CookieSettingsButton>
				<p>
					This policy describes the cookies used on SereneJannat.com. We
					sometimes place small data files called cookies on your device to
					help the storefront work properly.
				</p>

				<p>
					A cookie is a small text file (letters and numbers) that a website
					places on your computer, telephone or any other device when you visit
					the website, with information about your navigation on that website.
					The cookies are installed by request issued by the web-server to a
					browser (e.g.: Internet Explorer, Chrome) and does not contain any
					software, spyware or virus programs and cannot access information from
					the hardware of the user. The function of the cookie is to enable our
					website to remember your actions and preferences (such as login,
					language, font size and other display preferences) over a period of
					time, so you don't have to keep re-entering them whenever you come
					back to the site or browse from one page to another.
				</p>
				<br />
				<br />
				<h2>Do we use other tracking technologies?</h2>
				<p>
					Analytics lets Google Analytics measure visits, products viewed, cart
					activity and purchases. Marketing lets us use the Meta Pixel to measure
					ads and show relevant promotions. When you allow both, Google can also
					use ad click identifiers to connect an ad visit to a purchase. We keep
					Google ad personalization off.
				</p>
				<p>
					You can change your choices at any time. A Global Privacy Control signal
					turns off marketing and Google ad measurement. Essential cookies keep
					your cart and checkout working even if you decline both choices.
				</p>
			</div>
			<br />
			<br />
		</CookiePolicyWrapper>
	);
};

export default CookiePolicy;

const CookiePolicyWrapper = styled.div`
	padding-bottom: 50px;
	min-height: 700px;

	h1,
	h2 {
		font-size: 1.5rem;
		font-weight: bold;
		margin-top: 30px;
	}
`;

const CookieSettingsButton = styled.button`
	min-height: 44px;
	margin: 12px 0;
	padding: 7px 15px;
	border: 1px solid var(--serene-border);
	border-radius: 999px;
	color: var(--serene-ink);
	background: var(--serene-surface);
	font-weight: 700;
	cursor: pointer;

	&:focus-visible {
		outline: 2px solid var(--serene-focus);
		outline-offset: 3px;
	}
`;

