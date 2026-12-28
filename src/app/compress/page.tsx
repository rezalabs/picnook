import Compress from '../../components/tools/Compress';
import { pageMetadata, ToolSchema } from '../../utils/metadata';

const page = {
    title: 'Compress Images to a Quality or File Size',
    description: 'Make JPEG, PNG, WebP, and SVG files smaller, or bring them under a limit such as 200 KB. One image or a whole folder, on your own device.',
    path: '/compress',
};

export const metadata = pageMetadata(page);

export default function Page() {
    return (
        <>
            <ToolSchema {...page} />
            <Compress />
        </>
    );
}
