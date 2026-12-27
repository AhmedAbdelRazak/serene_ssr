import styled from "styled-components";
import { Button } from "antd";

export const StudioLayout = styled.div`
	display: grid;
	grid-template-columns: minmax(0, 1.15fr) minmax(340px, 0.9fr);
	align-items: start;
	gap: clamp(14px, 2.2vw, 34px);
	max-width: 1392px;
	margin: auto;

	@media (max-width: 900px) {
		grid-template-columns: minmax(0, 1fr);
		gap: 16px;
	}
`;

export const StudioHeading = styled.header`
	grid-column: 1 / -1;
	min-width: 0;
	display: grid;
	gap: 8px;

	a {
		width: fit-content;
		color: #4a6049;
		font-size: 0.9rem;
		font-weight: 700;
		text-underline-offset: 4px;
	}

	h1 {
		margin: 0;
		font: 600 clamp(1.9rem, 4vw, 3rem) / 1.08 Georgia, serif;
		color: #303930;
		overflow-wrap: anywhere;
	}

	p {
		max-width: 72ch;
		margin: 0;
		color: #51594e;
		font-size: 0.92rem;
		line-height: 1.65;
	}

	button {
		min-height: 32px;
		padding: 0 4px;
		border: 0;
		background: transparent;
		color: #435b43;
		text-decoration: underline;
		text-underline-offset: 3px;
		font: inherit;
		font-weight: 700;
		cursor: pointer;
	}
`;

export const StudioCanvas = styled.section`
	min-width: 0;
	position: sticky;
	top: var(--serene-sticky-offset, 76px);
	padding: clamp(7px, 1.15vw, 16px);
	border: 1px solid var(--serene-border, #e0e4da);
	border-radius: 22px;
	background: var(--serene-card, linear-gradient(142deg, #fffef9 7%, #f4f5ec 75%, #edf1e9));
	box-shadow: 0 18px 42px rgba(43, 61, 47, 0.07), inset 0 1px #ffffff;

	@media (max-width: 900px) {
		position: relative;
		top: auto;
		border-radius: 16px;
	}
`;

export const StudioCanvasLabel = styled.div`
	display: flex;
	align-items: center;
	flex-wrap: wrap;
	justify-content: space-between;
	gap: 4px 12px;
	padding: 4px 6px 10px;
	color: #526051;
	font-size: 0.82rem;

	> div {
		display: flex;
		align-items: baseline;
		flex-wrap: wrap;
		gap: 2px 8px;
	}

	strong {
		color: #354435;
		font-size: 0.88rem;
	}
`;

export const StudioMockupButton = styled.button`
	display: inline-flex;
	align-items: center;
	justify-content: center;
	gap: 6px;
	min-height: 44px;
	padding: 6px 10px;
	border: 1px solid var(--serene-border, #c8d2c3);
	border-radius: 10px;
	background: var(--serene-surface, linear-gradient(135deg, #fffef9, #edf3e9));
	color: var(--serene-ink, #354c37);
	font: inherit;
	font-weight: 700;
	line-height: 1.2;
	cursor: pointer;

	&:hover:not(:disabled) {
		border-color: #789175;
		background: #e8efe4;
	}

	&:focus-visible {
		outline: 2px solid var(--serene-focus, #466347);
		outline-offset: 2px;
	}

	&:disabled {
		color: #657364;
		cursor: not-allowed;
	}
`;

export const StudioControls = styled.div`
	min-width: 0;
	display: grid;
	gap: 14px;
`;

export const StudioPanel = styled.section`
	min-width: 0;
	display: grid;
	gap: 12px;
	padding: clamp(13px, 2vw, 20px);
	border: 1px solid var(--serene-border, #e2e6dc);
	border-radius: 16px;
	background: var(--serene-card, linear-gradient(152deg, #fffefa 27%, #f8faf4));
	box-shadow: 0 8px 24px rgba(45, 61, 48, 0.055), inset 0 1px #ffffff;

	h2 {
		margin: 0;
		color: #354035;
		font: 600 1.3rem / 1.25 Georgia, serif;
	}

	p {
		margin: 0;
		color: #556252;
		font-size: 0.86rem;
		line-height: 1.5;
	}
`;

export const StudioFields = styled.div`
	display: grid;
	grid-template-columns: repeat(auto-fit, minmax(min(100%, 140px), 1fr));
	gap: 10px;

	label {
		display: grid;
		gap: 5px;
		color: #3c4b39;
		font-size: 0.84rem;
		font-weight: 700;
	}

	select, input {
		box-sizing: border-box;
		min-width: 0;
		width: 100%;
		min-height: 44px;
		padding: 8px 9px;
		border: 1px solid #cbd3c6;
		border-radius: 9px;
		color: #354035;
		background: #fff;
		font: inherit;
		font-weight: 400;
		font-size: 16px;
	}
`;

export const StudioEditor = styled.details`
	min-width: 0;
	border: 1px solid var(--serene-border, #e2e6dc);
	border-radius: 16px;
	background: var(--serene-card, #fffdf9);

	> summary {
		cursor: pointer;
		padding: 14px 16px;
		color: #3e4e3c;
		font-weight: 700;
		min-height: 46px;
	}
`;

export const StudioEditorBody = styled.div`
	display: grid;
	gap: 12px;
	padding: 0 15px 15px;

	textarea {
		font-size: 16px;
	}

	p {
		margin: 0;
		color: #556252;
		font-size: 0.86rem;
		line-height: 1.5;
	}
`;

export const StudioEditorActions = styled.div`
	display: flex;
	flex-wrap: wrap;
	gap: 8px;

	button {
		min-height: 44px;
	}
`;

export const StudioPrimaryButton = styled(Button)`
	&&.ant-btn:not(:disabled) {
		border-color: #4b624b;
		background: var(--serene-emphasis, linear-gradient(135deg, #556f54, #3f573f));
		color: #fffef9;
		font-weight: 700;
		box-shadow: 0 5px 14px rgba(56, 79, 57, 0.17);
	}

	&&.ant-btn:not(:disabled):hover {
		border-color: #3e573e;
		background: linear-gradient(135deg, #4e684d, #354d36);
		color: #fff;
	}
`;

export const StudioPurchase = styled.div`
	display: grid;
	grid-template-columns: max-content minmax(0, 1fr) minmax(0, 1fr);
	align-items: center;
	gap: 8px;
	padding: 10px;
	background: var(--serene-surface, linear-gradient(135deg, #fffef9, #edf3e9));
	border: 1px solid var(--serene-border, #dfe6da);
	border-radius: 14px;
	color: #344134;

	button {
		min-height: 46px;
		padding-inline: 8px;
		white-space: normal;
	}

	@media (max-width: 900px) {
		position: sticky;
		bottom: max(6px, env(safe-area-inset-bottom));
		z-index: 6;
		box-shadow: 0 8px 24px rgba(51, 69, 50, 0.12);
	}

	@media (max-width: 370px) {
		grid-template-columns: 1fr 1fr;
		> strong {
			grid-column: 1 / -1;
		}
	}
`;
