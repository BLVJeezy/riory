import * as React from 'npm:react@18.3.1'
import {
  Body, Button, Container, Head, Heading, Html, Img, Preview, Section, Text, Hr, Link,
} from 'npm:@react-email/components@0.0.22'

const PORTAL_URL = 'https://www.riory.be/klantportaal'
const LOGO_URL = 'https://bqcxvvpawbwupornueww.supabase.co/storage/v1/object/public/email-assets/riory-logo.png'
import type { TemplateEntry } from './registry.ts'
import { FormSummary } from './form-summary.tsx'
import { RiorySignature } from './signature.tsx'

interface Props {
  voornaam?: string
  dienst?: string
  urgent?: boolean
  /** Set when the request came from the klantportaal: shows the login button. */
  portalEmail?: string
  [key: string]: any
}

const AfspraakConfirmation = ({ voornaam, dienst, urgent, portalEmail, ...rest }: Props) => (
  <Html lang="nl" dir="ltr">
    <Head />
    <Preview>Je afspraak-aanvraag bij Riory is goed ontvangen</Preview>
    <Body style={main}>
      <Container style={container}>
        <Section style={header}>
          <Img src={LOGO_URL} alt="Riory" width="180" style={logo} />
        </Section>

        <Section style={content}>
          <Heading style={h1}>
            {voornaam ? `Bedankt, ${voornaam}!` : 'Bedankt voor je aanvraag!'}
          </Heading>
          <Text style={text}>
            We hebben je afspraak-aanvraag goed ontvangen
            {dienst ? <> voor <strong>{dienst}</strong></> : null}.
          </Text>
          <Text style={text}>
            {urgent
              ? 'Je koos voor prioritaire behandeling: je aanvraag gaat voor op de rest en we zijn binnen 24 uur bij je ter plaatse. Hiervoor geldt een urgentietoeslag van 50%. We bellen je zo snel mogelijk. Voor noodgevallen kan je ons 24/7 bereiken op het nummer hieronder.'
              : 'Een van onze medewerkers neemt binnen 24 uur (op werkdagen) contact met je op om de afspraak te bevestigen.'}
          </Text>

          <FormSummary {...rest} voornaam={voornaam} dienst={dienst} urgent={urgent} />

          {portalEmail ? (
            <Section style={portalBox}>
              <Text style={infoTitle}>Volg je aanvraag in het klantenportaal</Text>
              <Text style={portalText}>
                Bekijk je afspraken, werkbonnen en facturen op één plek. Je account is gekoppeld aan
                dit e-mailadres: <strong>{portalEmail}</strong>
              </Text>
              <Button href={`${PORTAL_URL}?email=${encodeURIComponent(portalEmail)}`} style={portalButton}>
                Inloggen op het klantenportaal
              </Button>
            </Section>
          ) : null}

          <Section style={infoBox}>
            <Text style={infoTitle}>Heb je dringend hulp nodig?</Text>
            <Text style={infoText}>
              Bel onze 24/7 nooddienst:{' '}
              <Link href="tel:+32472502814" style={phoneLink}>
                +32 472 50 28 14
              </Link>
            </Text>
          </Section>

          <Hr style={hr} />

          <Text style={footerText}>
            Met vriendelijke groet,<br />
            Het Riory team
          </Text>
        </Section>

        <Section style={signatureWrap}>
          <RiorySignature />
        </Section>
      </Container>
    </Body>
  </Html>
)

export const template = {
  component: AfspraakConfirmation,
  subject: 'Je afspraak-aanvraag bij Riory is goed ontvangen',
  displayName: 'Afspraak bevestiging (klant)',
  previewData: {
    voornaam: 'Jason', naam: 'Balongo', dienst: 'Camera inspectie riool', urgent: false,
    klantType: 'particulier', email: 'jasonbalongo@gmail.com', telefoon: '0472502814',
    straat: 'Dorpsstraat', huisnummer: '12', postcode: '3600', plaats: 'Genk',
    beschrijving: 'Riool loopt traag leeg.',
    portalEmail: 'jasonbalongo@gmail.com',
  },
} satisfies TemplateEntry

const main = { backgroundColor: '#ffffff', fontFamily: 'Arial, Helvetica, sans-serif', margin: 0, padding: 0 }
const container = { maxWidth: '600px', margin: '0 auto', padding: '0' }
const header = { backgroundColor: '#ffffff', padding: '32px 32px 16px', textAlign: 'center' as const }
const logo = { display: 'block', margin: '0 auto', maxWidth: '180px', height: 'auto' }
const tagline = { color: '#FF6B00', fontSize: '13px', fontWeight: 'bold' as const, letterSpacing: '2px', margin: '12px 0 0', textTransform: 'uppercase' as const }
const content = { padding: '32px 32px 24px' }
const h1 = { fontSize: '22px', fontWeight: 'bold' as const, color: '#000000', margin: '0 0 16px' }
const text = { fontSize: '15px', color: '#333333', lineHeight: '1.6', margin: '0 0 14px' }
const infoBox = { backgroundColor: '#FFF4EC', borderLeft: '4px solid #FF6B00', padding: '16px 20px', margin: '24px 0', borderRadius: '4px' }
const infoTitle = { fontSize: '14px', fontWeight: 'bold' as const, color: '#000000', margin: '0 0 4px' }
const infoText = { fontSize: '15px', color: '#333333', margin: 0 }
const phoneLink = { color: '#FF6B00', fontWeight: 'bold' as const, textDecoration: 'none' }
const hr = { borderColor: '#eaeaea', margin: '28px 0 20px' }
const footerText = { fontSize: '14px', color: '#333333', margin: '0 0 12px' }
const signatureWrap = { padding: '0 0 24px' }
const portalBox = { backgroundColor: '#F7F7F7', border: '1px solid #eaeaea', padding: '20px', margin: '24px 0 0', borderRadius: '4px' }
const portalText = { fontSize: '15px', color: '#333333', lineHeight: '1.6', margin: '0 0 16px' }
const portalButton = { backgroundColor: '#FF6B00', color: '#ffffff', fontSize: '15px', fontWeight: 'bold' as const, textDecoration: 'none', padding: '12px 22px', borderRadius: '4px', display: 'inline-block' }
