import Compare from '../../components/tools/Compare';
import { pageMetadata, ToolSchema } from '../../utils/metadata';

const page = {
    title: 'Compare SVG Drawings and Images Side by Side',
    description: 'Paste SVG code or open images, see them side by side, hide the names to judge fairly, and keep the best one. Nothing is uploaded.',
    path: '/compare',
};

export const metadata = pageMetadata(page);

export default function Page() {
    return (
        <>
            <ToolSchema {...page} />
            <Compare />
        </>
    );
}
