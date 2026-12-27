import { useId } from "react";
import styled from "styled-components";
import { getPodArtworkFontSize } from "@/lib/pod-artwork.mjs";

import PodArtworkText from "./PodArtworkText";
import { buildGiftMessage } from "./podPersonalization";
import { getOccasionDesignPreset, POD_DESIGN_STYLES } from "./podDesignPresets";

export default function PodDesignPicker({
	occasion,
	name,
	value,
	surfaceColor,
	onChange,
	onStartFromScratch,
}) {
	const group = useId();
	const message = buildGiftMessage(occasion, name);
	const custom = value === "blank";

	return (
		<Picker>
			<legend>Design style</legend>
			<Choices $includeBlank={Boolean(onStartFromScratch)}>
				{POD_DESIGN_STYLES.map(({ id, label, description }) => {
					const art = getOccasionDesignPreset(occasion, id, { surfaceColor });
					const thumbnailFontSize = getPodArtworkFontSize({
						width: 100,
						height: 68,
						message,
						occasion,
						style: id,
						name,
					});
					return (
						<Choice key={id}>
							<Radio
								type='radio'
								name={group}
								value={id}
								checked={value === id}
								onChange={() => onChange(id)}
							/>
							<OptionBody>
								<Thumbnail
									aria-hidden='true'
									style={{ backgroundColor: art.artworkSurfaceColor }}
								>
									<ThumbnailArtwork style={{ "--thumbnail-font-size": `${thumbnailFontSize}cqw` }}>
										<PodArtworkText element={{
											...art,
											artworkName: name,
											text: message,
											color: art.textColor,
										}} />
									</ThumbnailArtwork>
								</Thumbnail>
								<ChoiceLabel>{label}</ChoiceLabel>
								<Description>{description}</Description>
							</OptionBody>
						</Choice>
					);
				})}
				{onStartFromScratch ? (
					<Scratch type='button' aria-pressed={custom} onClick={onStartFromScratch}>
						<OptionBody>
							<BlankThumbnail aria-hidden='true'>+</BlankThumbnail>
							<ChoiceLabel>Blank canvas</ChoiceLabel>
							<Description>Add your own text or photo</Description>
						</OptionBody>
					</Scratch>
				) : null}
			</Choices>
		</Picker>
	);
}

const Picker = styled.fieldset`
	min-inline-size: 0;
	margin: 0;
	padding: 0;
	border: 0;

	legend {
		margin-bottom: 0.6rem;
		padding: 0;
		color: #3b4a3b;
		font-weight: 700;
		font-size: 0.95rem;
	}
`;

const Choices = styled.div`
	display: grid;
	grid-template-columns: repeat(${({ $includeBlank }) => ($includeBlank ? 4 : 3)}, minmax(0, 1fr));
	gap: 0.55rem;

	@media (max-width: 600px) {
		grid-template-columns: repeat(2, minmax(0, 1fr));
	}
`;

const Choice = styled.label`
	position: relative;
	display: flex;
	min-width: 0;
	cursor: pointer;
`;

const Radio = styled.input`
	position: absolute;
	inline-size: 1px;
	block-size: 1px;
	overflow: hidden;
	clip-path: inset(50%);

	&:focus-visible + div {
		outline: 2px solid #547254;
		outline-offset: 2px;
	}

	&:checked + div {
		border-color: #869982;
		background: linear-gradient(135deg, #f5f8f1, #e9f0e5);
		box-shadow: inset 0 0 0 1px #869982;
	}
`;

const OptionBody = styled.div`
	box-sizing: border-box;
	display: flex;
	flex: 1;
	flex-direction: column;
	gap: 0.2rem;
	min-width: 0;
	padding: 0.45rem;
	border: 1px solid #dde4d8;
	border-radius: 0.75rem;
	background: #fffefa;
	color: #354235;

	@media (hover: hover) {
		&:hover {
			border-color: #869982;
		}
	}
`;

const Thumbnail = styled.div`
	box-sizing: border-box;
	container-type: inline-size;
	display: grid;
	place-items: center;
	min-height: 5rem;
	min-width: 0;
	padding: 0.32rem 0.4rem;
	border-radius: 0.35rem;
	text-align: center;
`;

const ThumbnailArtwork = styled.div`
	width: 100%;
	min-width: 0;
	font-size: 0.7rem;
	font-size: min(1.05rem, var(--thumbnail-font-size));
`;

const ChoiceLabel = styled.span`
	padding-inline: 0.1rem;
	font-size: 0.82rem;
	font-weight: 700;
`;

const Description = styled.span`
	padding-inline: 0.1rem;
	color: #536052;
	font-size: 0.7rem;
	line-height: 1.35;
`;

const Scratch = styled.button`
	display: flex;
	min-width: 0;
	padding: 0;
	border: 0;
	border-radius: 0.75rem;
	background: transparent;
	color: inherit;
	text-align: start;
	font: inherit;
	cursor: pointer;

	&[aria-pressed='true'] > div {
		border-color: #869982;
		background: linear-gradient(135deg, #f5f8f1, #e9f0e5);
		box-shadow: inset 0 0 0 1px #869982;
	}

	&:focus-visible {
		outline: 2px solid #547254;
		outline-offset: 2px;
	}
`;

const BlankThumbnail = styled(Thumbnail)`
	border: 1px dashed #a5b4a0;
	border-radius: 0.45rem;
	background: linear-gradient(145deg, #fffefa, #eff3ea);
	color: #4e664e;
	font-size: 1.5rem;
	font-weight: 400;
`;
