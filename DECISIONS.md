# Testing decisions

## Test data

Chtěl jsem, aby měl každý test vlastní data a aby se testy při paralelním běhu navzájem neovlivňovaly. V Playwrightu používám fixturu, která pro každý test pomocí SQL vytvoří zákazníka, kategorii a dva produkty. Díky `randomUUID()` má každý zákazník jedinečný kód, každá kategorie jedinečný název a každý produkt jedinečné SKU.

Objednávky vytvářím a upravuji přes API služby Orders, protože přímým zápisem do databáze bych obešel frontu zpráv. Každý test kontroluje svou objednávku podle jejího ID.

Testy můžu spouštět opakovaně se čtyřmi paralelními workery bez čištění databáze. Časem se ale data hromadí. Pokud bychom testy pravidelně spouštěli v CI, používal bych samostatnou testovací databázi a mezi jednotlivými běhy bych ji vracel do výchozího stavu.

## Waiting

Požadavek na potvrzení nebo zrušení objednávky posílám jen jednou. Potom pomocí `expect.poll()` opakovaně volám API služby Production, dokud se neobjeví očekávané výrobní příkazy nebo se nezmění jejich stav. Čas začínám měřit těsně před odesláním požadavku, takže do limitu 15 sekund se počítá i čekání na odpověď.

Když při rušení objednávky vyprší časový limit, ve výsledku testu vidím ID objednávky a rozdíl mezi očekávanými a skutečnými údaji. Díky tomu jsem viděl, které výrobní příkazy zůstaly ve stavu `planned`.

## AGENTS.md

Teprve se učím psát pokyny pro AI agenty. První návrh, který agent připravil, se mi nelíbil. Byl moc dlouhý a těžko jsem se v něm orientoval. Požádal jsem proto agenta, aby ho zkrátil a zaměřil se na požadavky z `TASK.md` a `SPEC.md`.

U tak malého projektu mi pro čitelnost testů stačilo pár jednoduchých pravidel. Požádal jsem agenta o krátké komentáře k částem Arrange, Act a Assert. Když jsem si všiml, že ve dvou testech voláme stejné API stejným způsobem, přidal jsem pravidlo, aby agent taková volání přesunul do společných pomocných funkcí.

## Trust

Zkusil jsem svůj test schválně rozbít, abych zjistil, jaké chyby dokáže odhalit. Kdyby třeba služba Production u dvou položek prohodila množství 2 a 5, celkový počet kusů by pořád seděl. Proto kontroluji množství u každé položky zvlášť.

Hodně času mi zabralo ruční ověřování jednotlivých kroků. Abych mohl zprávu poslat znovu, musel jsem v jedné databázi najít její ID, v aplikaci Bruno ji znovu odeslat a ve druhé databázi ověřit, kdy ji služba Production zpracovala. Teprve pak jsem mohl porovnat záznamy před opakovaným odesláním a po něm.

Nakonec jsem požádal agenta, aby prošel všechny čtyři testy. Upozornil mě, že služba Production vyplní pole `processed_at` i v případě chyby. Proto jsem se rozhodl kontrolovat také pole `result`, aby test při hodnotě `failed` selhal.

## Findings

S nasazením aplikace do provozu bych počkal, dokud obě chyby neopravíme a opravy znovu neověříme.

- **Zrušení objednávky.** Služba Orders přijala požadavek na zrušení objednávky, ale oba výrobní příkazy zůstaly i po 15 sekundách ve stavu `planned`. Tuto chybu bych opravil před nasazením. Pokud pekárna připraví zrušenou objednávku, zbytečně zaplatí za suroviny, energii a práci zaměstnanců. Může se tím také zpozdit příprava dalších objednávek, což může poškodit pověst pekárny.
- **Opakované doručení zprávy.** V aplikaci Bruno jsem ručně znovu odeslal zprávu se stejným `requestId` a zkontroloval databázi. Pro stejné dvě položky objednávky v ní po opakovaném doručení byly čtyři výrobní příkazy místo původních dvou. Pekárna by tak mohla připravit dvojnásobek objednaného množství.

Před doplněním poslední kontroly v testu opakovaného doručení jsem všechny čtyři scénáře spustil dvakrát se čtyřmi workery nad stejnou databází. Testy potvrzení objednávky a vytvoření konceptu v obou případech prošly. Testy zrušení objednávky a opakovaného doručení zprávy pokaždé selhaly.

## Next

Kdybych měl ještě jeden den, zaměřil bych se nejdřív na scénáře, které mají přímý dopad na zákazníky. Ověřil bych, jestli se při krátkém výpadku služby Production neztratí potvrzená objednávka a jestli opožděná zpráva o potvrzení nemůže vrátit už zrušenou objednávku do výroby.
Jakmile by testů přibylo, rozdělil bych je podle funkcí aplikace a přidal tagy `@smoke` a `@regression`. V CI bych při každé změně v pull requestu spouštěl rychlé smoke testy. Celou regresní sadu bych spouštěl třeba jednou denně podle toho, jak často se změny dostávají do hlavní větve. Po každém běhu bych týmu zpřístupnil přehled výsledků, aby bylo hned vidět, co selhalo a proč.
