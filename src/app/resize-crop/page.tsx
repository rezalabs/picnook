import Resize from '../../components/tools/Resize';
import { pageMetadata, ToolSchema } from '../../utils/metadata';

const page = {
    title: 'Resize and Crop Images',
    description: 'Resize to exact pixels, a percentage, or ready-made social sizes, and choose what gets trimmed. Runs entirely in your browser.',
    path: '/resize-crop',
};

export const metadata = pageMetadata(page);

export default function Page() {
    return (
        <>
            <ToolSchema {...page} />
            <Resize />
        </>
    );
}
