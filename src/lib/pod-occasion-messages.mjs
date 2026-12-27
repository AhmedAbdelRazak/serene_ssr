const occasionLineMap = {
	Birthday: {
		withName: (name) => `Happy Birthday, ${name}!`,
		withoutName: "Happy Birthday!",
	},
	Anniversary: {
		withName: (name) => `Happy Anniversary, ${name}!`,
		withoutName: "Happy Anniversary!",
	},
	Wedding: {
		withName: (name) => `Congrats on your wedding, ${name}!`,
		withoutName: "Congrats on your wedding!",
	},
	Graduation: {
		withName: (name) => `Congrats, ${name} - you did it!`,
		withoutName: "Congrats - you did it!",
	},
	"Baby Shower": {
		withName: (name) => `Celebrating Baby ${name}!`,
		withoutName: "Celebrating a new little one!",
	},
	"Bridal Shower": {
		withName: (name) => `Showered with love, ${name}!`,
		withoutName: "Showered with love!",
	},
	Housewarming: {
		withName: (name) => `Home sweet home, ${name}!`,
		withoutName: "Home sweet home!",
	},
	"Mother's Day": {
		withName: (name) => `Happy Mother's Day, ${name}!`,
		withoutName: "Happy Mother's Day!",
	},
	"Father's Day": {
		withName: (name) => `Happy Father's Day, ${name}!`,
		withoutName: "Happy Father's Day!",
	},
	"Valentine's Day": {
		withName: (name) => `Happy Valentine's Day, ${name}!`,
		withoutName: "Happy Valentine's Day!",
	},
	Ramadan: {
		withName: (name) => `Ramadan Mubarak, ${name}!`,
		withoutName: "Ramadan Mubarak!",
	},
	Eid: {
		withName: (name) => `Eid Mubarak, ${name}!`,
		withoutName: "Eid Mubarak!",
	},
	Christmas: {
		withName: (name) => `Merry Christmas, ${name}!`,
		withoutName: "Merry Christmas!",
	},
	Thanksgiving: {
		withName: (name) => `Grateful for you, ${name}!`,
		withoutName: "Grateful for you!",
	},
	Retirement: {
		withName: (name) => `Happy Retirement, ${name}!`,
		withoutName: "Happy Retirement!",
	},
	"Get Well Soon": {
		withName: (name) => `Get well soon, ${name}!`,
		withoutName: "Get well soon!",
	},
	"New Baby": {
		withName: (name) => `Welcome baby ${name}!`,
		withoutName: "Welcome, little one!",
	},
	"Just Because": {
		withName: (name) => `Made with love for ${name}`,
		withoutName: "Made with love",
	},
};

export function formatPodGiftMessage(occasion, name) {
	const template = Object.hasOwn(occasionLineMap, occasion) ? occasionLineMap[occasion] : null;
	if (!template) return name ? "Made with love for " + name : "Made with love";
	return name ? template.withName(name) : template.withoutName;
}
