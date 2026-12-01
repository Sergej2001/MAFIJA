# v0.5 — Podešavanje i tok mobilne partije

## Etapa E — Podešavanje partije

Implementiran je produkcijski prikaz **Podesi partiju** u lobiju, sa
papirnim dokumentima, izabranim opcijama u tamnocrvenoj boji i tematskim
prekidačima. Isti postojeći editor čuva CLASSIC, EXTENDED i CUSTOM
podešavanja. CUSTOM uloge i vreme imaju odvojene nacrte, potvrdu i reset.
Validacija koristi isti kapacitet i aktuelan broj igrača kao do sada.
Prošlo je 29 ciljanih testova, TypeScript i ESLint. Korisnički vizuelni
pregled i fizička provera čekaju zajednički pregled etapa D–H.

## Etapa F — Uloge i privatne akcije

Lična uloga koristi poverljivi RoleDossier sa neutralnom siluetom.
Postojeće privatne informacije o timu, partneru, meti, štitu i oživljavanju
ostaju uz dosije. Raspoložive mete sa servera prikazuju se u zajedničkim
dosijeima, sa tamnocrvenim okvirom i kvačicom za izbor. Privatni nalazi
koriste papirni dokument. Kontrole koriste postojeće zahteve i
autorizaciju. Prošlo je 29 ciljanih testova, TypeScript i ESLint.
Vizuelni i fizički pregled čekaju objedinjenu proveru.

## Etapa G — Aktivne faze

Noć, jutro, diskusija i glasanje koriste papirne dokumente, zajedničke
dosijee i PhaseTimer. Rokovi, trajanja i mašine stanja ostaju u postojećim
hookovima i na serveru. Dnevni izbor, preskakanje, privatni jutarnji
rezultati i mafijaški međukrugovi koriste iste postojeće komande.

Zajednički RoomControls otvara iste stvarne audio i globalne kontrole u
lobiju i partiji. Fazni prikaz ostaje montiran dok je panel otvoren.
Cinema Controller Mode zadržava prikaz privatne akcije i sažeti tajmer,
poruku za praćenje igre na TV-u i automatski povratak punog prikaza.
Prošla su 33 ciljana testa, TypeScript i ESLint. Fizički i vizuelni
pregled ostaju otvoreni.
