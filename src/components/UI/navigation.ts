export interface NavItem {
    to: string;
    label: string;
    /** The job in the words of the person who has it. */
    need: string;
    detail: string;
}

/** The tools, in the order they appear everywhere. */
export const tools: NavItem[] = [
    { to: '/compress', label: 'Compress', need: 'Make the file smaller', detail: 'Pick a quality, or name a limit such as 200 KB and let Picnook meet it.' },
    { to: '/convert', label: 'Convert', need: 'Change the format', detail: 'Save as JPEG, PNG, or WebP when a site refuses the one you have.' },
    { to: '/resize-crop', label: 'Resize', need: 'Change the size or crop', detail: 'Exact pixels, percentages, or ready-made shapes for posts and headers.' },
    { to: '/safety', label: 'Clean', need: 'Remove hidden data', detail: 'See the location, device, and names stored in a photo, then cut them out.' },
    { to: '/favicon', label: 'Icons', need: 'Make website icons', detail: 'One picture in, a full favicon set and the code to paste out.' },
    { to: '/compare', label: 'Compare', need: 'Choose between versions', detail: 'Put drawings or photos side by side, hide their names, and pick one.' },
];

export const pages = [
    { to: '/learn', label: 'Guide' },
    { to: '/about', label: 'Privacy' },
];
