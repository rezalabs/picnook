import Convert from '../../components/tools/Convert';
import { pageMetadata, ToolSchema } from '../../utils/metadata';

const page = {
    title: 'Convert Images to JPEG, PNG, or WebP',
    description: 'Change image formats without uploading anything. Opens JPEG, PNG, WebP, AVIF, GIF, BMP, and SVG, one at a time or in bulk.',
    path: '/convert',
};

export const metadata = pageMetadata(page);

export default function Page() {
    return (
        <>
            <ToolSchema {...page} />
            <Convert />
        </>
    );
}
