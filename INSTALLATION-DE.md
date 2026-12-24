# Allsky Player 0.1.15 · manuell testen

1. Sichere deinen bestehenden Ordner `/config/custom_components/allsky_player`, falls du schon eine Version installiert hast.
2. Entpacke die ZIP und kopiere den enthaltenen Ordner `custom_components/allsky_player` vollständig in `/config/custom_components`. Bei einem Update ersetzt er den bisherigen Integrationsordner. Die Integration in Home Assistant nicht löschen und die Kamera nicht neu einrichten.
3. Starte Home Assistant neu. Öffne das Dashboard anschließend neu.
4. Bearbeite die Allsky-Player-Karte. Unter **Ansicht** kannst du **Objektiv (Fisheye)** oder **LCD (Vollbild)** wählen. Bei einer neuen Installation zuerst die Integration unter **Einstellungen → Geräte & Dienste** hinzufügen.
5. Nutze zum Haptiktest die Home-Assistant-Companion-App. In der Integration muss **Haptisches Feedback** aktiv sein. Die Browser-Testseite bestätigt die ausgelösten Ereignisse, nicht die tatsächliche Vibration eines Smartphones.

Die neue LCD-Ansicht verwendet dieselben Quellen wie die Objektivansicht. Eine einzelne Karte zeigt nur die gewählte Variante. In der Seitenleiste lässt sich die Darstellung separat umschalten. **LCD-Größe** im Zahnrad gilt temporär; den Standard stellst du in der Kartenkonfiguration ein.

Bei einem manuellen Test über einer Marketplace-Installation können spätere Marketplace-Updates diese Dateien ersetzen.

Für Standardarchive von AllskyTeam kann bei der Neukonfiguration der Platzhalter `YYYYMMDD` stehen bleiben, z. B. `/allsky/videos/allsky-YYYYMMDD.mp4`, `/allsky/startrails/startrails-YYYYMMDD.jpg` und `/allsky/keograms/keogram-YYYYMMDD.jpg`. Der Player sucht automatisch die neueste verfügbare Datei (heute und die vorherigen 14 Tage). Feste Latest-Links bleiben unverändert.

Im eigenständigen Player in der HA-Seitenleiste öffnet ☰ oben links die normale Home-Assistant-Navigation. Dashboard-Karten nutzen weiterhin die Navigation des Dashboards.
