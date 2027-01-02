[English](./README.md) | [中文](./README.cn.md) | **Deutsch**

# 🐾 PawHaven – Plattform für Tierrettung und Adoption

![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?logo=typescript&logoColor=white)
![React](https://img.shields.io/badge/React-20232a?logo=react&logoColor=61dafb)
![Node.js](https://img.shields.io/badge/Node.js-43853D?logo=node.js&logoColor=white)
![NestJS](https://img.shields.io/badge/NestJS-E0234E?logo=nestjs&logoColor=white)
![pnpm](https://img.shields.io/badge/Package-pnpm-F69220?logo=pnpm&logoColor=white)
[![Lizenz: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](./LICENSE)

**PawHaven** ist eine Full-Stack-Plattform zur Unterstützung der **Rettung und Adoption von streunenden Tieren**. Sie bringt freiwillige Helfer, potenzielle Adoptanten und die Community zusammen.

Nutzer können Rettungsfälle melden, den Fortschritt von Rettungsaktionen verfolgen und Erfahrungsberichte teilen. So werden Informationen zu hilfsbedürftigen Tieren sichtbarer und Rettungsaktivitäten besser koordiniert.

Neben der Anwendung selbst ist PawHaven auch ein praxisorientiertes Full-Stack-Engineering-Projekt mit Fokus auf skalierbare Architektur, wartbaren Code und effiziente Entwicklungsabläufe.


## Zentraler Produktablauf

Das folgende Diagramm zeigt den wichtigsten Ablauf in PawHaven – von der Meldung eines streunenden Tieres über Rettung und Versorgung bis hin zur Adoption.

```mermaid
flowchart TD
    A["Jemand entdeckt ein streunendes Tier"] --> B["Tier melden"]
    B --> C["PENDING_REVIEW<br/>Noch nicht öffentlich sichtbar"]
    C --> D["Ein Volunteer prüft die Meldung"]

    D -->|Ablehnen| E["REJECTED<br/>Bleibt unveröffentlicht"]
    D -->|Genehmigen| F["NEEDS_HELP<br/>Wird öffentlich sichtbar"]

    F --> G["Community kann das Tier entdecken, folgen und kommentieren"]
    F --> H["Rettungs- und Versorgungsablauf"]

    H --> I["Ein Nutzer beantragt eine Statusänderung"]
    I --> J["Ein Volunteer prüft den Antrag"]
    J -->|Ablehnen| H
    J -->|Genehmigen| K["Der offizielle Tierstatus wird aktualisiert"]
    K --> L["Rettung, Behandlung und Genesung"]
    L --> M["Bei Bedarf: AWAITING_ADOPTION"]
    M --> N["ADOPTED nach abgeschlossener Adoptionsübergabe"]
```

---

## Wie ich PawHaven entwickle

| Dokument | Inhalt |
| --- | --- |
| [Systemarchitektur](./docs/context/system-architecture-overview.md) | Services, Pakete, Datenflüsse und Deployment |
| [Frontend-Architektur](./docs/context/frontend-architecture.md) | Frontend-Einheiten und Abhängigkeitsregeln |
| [Backend-Architektur](./docs/context/backend-architecture.md) | Backend-Services, Module und Abhängigkeiten |
| [Design Tokens](./docs/how-i-build/design-tokens.md) | Aufbau und Durchsetzung des Design-Token-Systems |
| [UI-Komponentenbibliothek](./docs/how-i-build/ui-library.md) | Komponenten, Qualitätsprüfungen und Nutzung |

---

## 🚀 Technologie-Stack und Highlights

| Bereich | Technologien | Schwerpunkt |
| --- | --- | --- |
| Frontend | React, TypeScript, React Query, React Hook Form | Komponentenbasierte UI mit typisiertem Datenabruf und Formularhandling |
| UI und Designsystem | Gemeinsames UI-Paket, Design Tokens | Wiederverwendbare Komponenten und einheitliches Styling |
| Backend | Node.js, NestJS | Modular aufgebaute Services mit klaren Zuständigkeiten |
| Architektur | Monorepo, pnpm Workspaces, API Gateway, Microservices | Gemeinsame Pakete und unabhängig strukturierte Backend-Services |
| Daten und Integration | MongoDB, REST APIs | Persistente Anwendungsdaten und Kommunikation zwischen Services |
| KI-gestütztes Engineering | OpenCode, wiederverwendbare Skills, Agents, Workflow-Befehle | Strukturierte Planung, Implementierung, Tests und architekturbasierte Reviews |

### Backend-Architektur

Das Backend besteht aus vier Services:

- **API Gateway:** Einziger öffentlich erreichbarer Einstiegspunkt für Browser-Anfragen; übernimmt unter anderem Proxying, CORS, Rate Limiting und die Weitergabe interner Identitätsinformationen.
- **Core Service:** Modularer Monolith mit den zentralen Geschäftsmodulen, beispielsweise Rettungsfälle, Adoption und Ratgeber.
- **Auth Service:** Zuständig für Zugangsdaten, Benutzeridentitäten, Sessions und JWT-Ausstellung.
- **Document Service:** Eigenständig deploybarer Service für PDF-Rendering, Dateispeicherung und E-Mail-Versand.

Die Services kommunizieren über HTTP. Innerhalb des Core Service sorgen klar definierte Modulgrenzen für eine wartbare Struktur. Der gesamte externe Datenverkehr läuft über das API Gateway.

---

## 🤖 KI-gestützter Entwicklungsprozess

**`.opencode/`** bildet die KI-gestützte Entwicklungsumgebung von PawHaven. Ein Agent-Orchestrator strukturiert Entwicklungsaufgaben in einen nachvollziehbaren Ablauf:

`Planung → Agenten koordinieren → Tests ausführen → Architektur und Implementierung prüfen → Wissen aktualisieren`

👉 [Entwicklungsumgebung ansehen](./.opencode/) – mit Skills, Slash-Command-Workflows, Agents und verbindlichen Projektregeln.

---

## 🧑‍💻 Lokale Entwicklung

Eine Schritt-für-Schritt-Anleitung zum Installieren, Bauen und Starten aller Anwendungen und Services findest du in der [Anleitung zur lokalen Entwicklung](./docs/context/development.md).

Kurz gesagt:

```bash
pnpm install
pnpm build:local
pnpm dev:local
```

---

## 🤝 Community und Beiträge

PawHaven ist ein offenes Projekt, das kontinuierlich weiterentwickelt wird. Wenn du dich für Tierrettung, Open Source oder die technische Weiterentwicklung des Projekts interessierst, bist du herzlich willkommen.

**Du möchtest beitragen?**

Bitte lies vor deinem Beitrag den [Contributing Guide](./CONTRIBUTING.md).

**Zuerst ein Issue erstellen:** Jeder Beitrag beginnt mit einem Issue. Besprich den Vorschlag und warte auf die Abstimmung des Umfangs, bevor du mit der Implementierung beginnst. Verknüpfe den Pull Request anschließend mit `Closes #<issue-number>`. Externe Mitwirkende ohne Schreibrechte arbeiten über einen Fork; Projektmitwirkende mit Schreibrechten können direkt im Hauptrepository einen Branch erstellen.

Du kannst mich auch direkt über [WhatsApp](https://wa.me/8619102632826) kontaktieren, um Ideen und mögliche Beiträge zu besprechen.

**Beiträge und Feedback sind willkommen!**

---

## 📄 Lizenz

PawHaven steht unter der [MIT-Lizenz](./LICENSE).
