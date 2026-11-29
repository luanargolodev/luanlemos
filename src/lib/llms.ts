import { getContent } from '@/content'
import { locales } from '@/i18n/config'
import { getMessages } from '@/i18n/messages'
import { cvHref, href, homeHref } from '@/i18n/routing'
import { site } from '@/data/site'

function absolute(path: string) {
  return `${site.url}${path}`
}

/**
 * Builds the llms.txt file for a locale following the spec from llmstxt.org:
 * a single H1, a blockquote summary, then H2 sections whose items are
 * Markdown links with absolute URLs and a short description.
 */
export async function buildLlmsTxt(locale: string) {
  const [content, messages] = await Promise.all([
    getContent(locale),
    getMessages(locale),
  ])
  const { profile, experience, projects, techGroups, certifications, resume } =
    content

  const pageLinks: Array<[string, string, string]> = [
    [messages.common.home, homeHref(locale), messages.meta.home.description],
    [messages.nav.about, href(locale, 'about'), messages.meta.about.description],
    [
      messages.nav.experience,
      href(locale, 'experience'),
      messages.meta.experience.description,
    ],
    [
      messages.nav.projects,
      href(locale, 'projects'),
      messages.meta.projects.description,
    ],
    [messages.nav.stack, href(locale, 'stack'), messages.meta.stack.description],
    [
      messages.nav.contact,
      href(locale, 'contact'),
      messages.meta.contact.description,
    ],
    [
      messages.common.curriculumWeb,
      cvHref(locale),
      messages.meta.resume.description,
    ],
  ]

  const lines: string[] = [
    `# ${profile.fullName} — ${profile.role}`,
    '',
    `> ${messages.meta.home.description}`,
    '',
    messages.llms.intro,
    '',
    `## ${messages.llms.pages}`,
    ...pageLinks.map(
      ([label, path, description]) =>
        `- [${label}](${absolute(path)}): ${description}`,
    ),
    '',
    `## ${messages.llms.projects}`,
    ...projects.map(
      (project) =>
        `- [${project.title} — ${project.client} (${project.year})](${absolute(
          href(locale, 'project', { slug: project.slug }),
        )}): ${project.summary} ${messages.llms.stackLabel}: ${project.stack.join(
          ', ',
        )}.${project.url ? ` ${messages.llms.siteLabel}: ${project.url}` : ''}`,
    ),
    '',
    `## ${messages.llms.profile}`,
    `- ${messages.llms.fullName}: ${profile.fullName} (${profile.name})`,
    `- ${messages.llms.role}: ${profile.role}`,
    `- ${messages.llms.location}: ${profile.location}`,
    `- ${messages.llms.availability}: ${profile.availability}`,
    `- ${messages.llms.objective}: ${resume.objective}`,
    `- ${messages.llms.keySkills}: ${resume.keySkills}`,
    `- ${messages.llms.openTo}: ${resume.openTo}`,
    `- ${messages.llms.education}: ${profile.education.course}, ${
      profile.education.institution
    } (${profile.education.period})`,
    '',
    `## ${messages.llms.experience}`,
    ...experience.flatMap((item) => [
      `- ${item.role} — ${item.company} (${item.start}${
        item.end ? ` – ${item.end}` : ''
      }): ${item.summary}`,
      ...item.achievements.map((achievement) => `  - ${achievement}`),
    ]),
    '',
    `## ${messages.llms.stack}`,
    ...techGroups.map(
      (group) =>
        `- ${group.label}: ${group.items.map((item) => item.name).join(', ')}`,
    ),
    '',
    `## ${messages.llms.ats}`,
    ...resume.skillGroups.map((group) => `- ${group.label}: ${group.items}`),
    '',
    `## ${messages.llms.certifications}`,
    ...certifications.map(
      (item) =>
        `- ${item.title} — ${item.issuer} (${item.year}, ${item.type}): ${item.description}`,
    ),
    '',
    `## ${messages.common.curriculum}`,
    `- [${messages.common.curriculumWeb}](${absolute(cvHref(locale))}): ${
      messages.common.curriculumWebHint
    }`,
    `- [${messages.common.curriculumPdf}](${absolute(profile.cvUrl)}): ${
      messages.common.curriculumPdfHint
    }`,
    `- [CV JSON](${absolute(`/${locale}/cv.json`)}): ${messages.llms.cvJson}`,
    '',
    `## ${messages.llms.languages}`,
    ...locales.map(
      (item) =>
        `- [${item.label}](${absolute(`/${item.code}/llms.txt`)}): ${item.htmlLang}`,
    ),
    '',
    `## ${messages.nav.contact}`,
    `- [E-mail](mailto:${profile.email}): ${profile.email}`,
    ...profile.socials.map(
      (social) => `- [${social.label}](${social.href}): ${social.handle}`,
    ),
    `- [WhatsApp](${profile.whatsapp}): ${profile.phone}`,
    '',
    `## ${messages.llms.links}`,
    `- [Sitemap](${absolute('/sitemap.xml')}): ${messages.llms.sitemapHint}`,
    `- [robots.txt](${absolute('/robots.txt')}): ${messages.llms.robotsHint}`,
    '',
  ]

  return lines.join('\n')
}
