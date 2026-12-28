import { GITHUB_REPOSITORY_URL } from '../utils/site';

const ANSWERS = [
    { question: 'Where do my images go?', answer: 'Nowhere. Your browser opens the file, changes it, and saves the result. No copy is made anywhere else, and closing the tab clears everything.' },
    { question: 'Is that only a promise?', answer: 'No. Each page carries a content security policy that tells your browser to refuse background connections to any other server. That rule is enforced by the browser, not by us.' },
    { question: 'What is stored on my device?', answer: 'The site itself, so it opens without a connection, your choice of light or dark if you make one, and the settings you changed in each tool, such as quality or a site name. No images, no cookies.' },
    { question: 'Who knows that I visited?', answer: 'There is no analytics and no account. The site is served by GitHub Pages, which records requests for its pages as any web host does. No image is part of those requests.' },
];

export default function About() {
    return (
        <div className="max-w-measure py-10 sm:py-14">
            <h1 className="text-3xl font-extrabold">Your images stay on your device</h1>
            <p className="mt-4 text-lg text-ink-soft">
                Most free image tools take a copy of your file. A browser can already open, change, and save pictures by
                itself, so Picnook has it do exactly that.
            </p>
            <dl className="mt-10 border-t border-ink">
                {ANSWERS.map(({ question, answer }) => (
                    <div key={question} className="border-b border-rule py-5">
                        <dt className="text-lg font-bold">{question}</dt>
                        <dd className="mt-1.5 text-base text-ink-soft">{answer}</dd>
                    </div>
                ))}
            </dl>
            <h2 className="mt-12 text-xl font-extrabold">Check it yourself</h2>
            <ol className="mt-3 list-decimal space-y-2 pl-6 text-base text-ink-soft">
                <li>Open any tool, then turn off your internet connection.</li>
                <li>Open an image, change it, and save it. Everything still works.</li>
                <li>
                    If you would rather read the code, it is all{' '}
                    <a href={GITHUB_REPOSITORY_URL} target="_blank" rel="noopener noreferrer" className="text-link">on GitHub</a>.
                </li>
            </ol>
        </div>
    );
}
