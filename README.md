# System zgłoszeń Ticket System z OAuth 2.0

**Autor:** Kamil Żak

**Grupa:** 4

## Opis projektu

Celem projektu było zabezpieczenie aplikacji internetowej przy użyciu standardu OAuth 2.0.

Aplikacja umożliwia tworzenie i zarządzanie zgłoszeniami (ticketami). Użytkownicy logują się przy użyciu serwera autoryzacji Keycloak, a następnie mogą wykonywać operacje na swoich zgłoszeniach. Administrator posiada dodatkowe uprawnienia pozwalające na przeglądanie wszystkich zgłoszeń.

Projekt składa się z:

* Frontendu React
* Backendu Node.js + Express
* Bazy danych PostgreSQL
* Serwera autoryzacji Keycloak
* Mechanizmu OAuth 2.0 Authorization Code Flow z PKCE

---

# Wykorzystane technologie

## Frontend

* React
* Vite
* keycloak-js
* react-hot-toast

## Backend

* Node.js
* Express
* PostgreSQL
* jsonwebtoken
* jwks-rsa
* cors

## Autoryzacja

* OAuth 2.0
* OpenID Connect
* Keycloak
* PKCE (Proof Key for Code Exchange)

## Baza danych

* PostgreSQL 16

---

# Uruchomienie projektu

## 1. Uruchomienie Keycloak

```bash
docker run -d ^
  --name keycloak ^
  -p 8080:8080 ^
  -e KEYCLOAK_ADMIN=admin ^
  -e KEYCLOAK_ADMIN_PASSWORD=admin ^
  quay.io/keycloak/keycloak:latest start-dev
```

Panel administracyjny:

```txt
http://localhost:8080
```

Dane logowania:

```txt
login: admin
hasło: admin
```

---

## 2. Uruchomienie PostgreSQL

```bash
docker run -d ^
  --name ticket-postgres ^
  -e POSTGRES_DB=tickets ^
  -e POSTGRES_USER=postgres ^
  -e POSTGRES_PASSWORD=postgres ^
  -p 5435:5432 ^
  -v ticket-postgres-data:/var/lib/postgresql/data ^
  postgres:16
```

---

## 3. Konfiguracja Keycloak

### Utworzenie realm

```txt
tickets-realm
```

### Utworzenie klienta

```txt
frontend
```

Konfiguracja klienta:

```txt
Client authentication: OFF
Standard Flow: ON
Valid Redirect URIs:
http://localhost:5173/*

Web Origins:
http://localhost:5173
```

### PKCE

Dla klienta należy włączyć:

```txt
PKCE: S256
```

### Role

Utworzone role:

```txt
admin
user
```

### Użytkownicy

Przykładowi użytkownicy:

```txt
admin
user
```

Administratorowi należy przypisać rolę:

```txt
admin
```

---

## 4. Konfiguracja backendu

W katalogu backend należy utworzyć plik:

```txt
.env
```

Zawartość:

```env
PORT=3000

DB_HOST=localhost
DB_PORT=5435
DB_NAME=tickets
DB_USER=postgres
DB_PASSWORD=postgres

KEYCLOAK_BASE_URL=http://localhost:8080
KEYCLOAK_REALM=tickets-realm
```

### Znaczenie zmiennych środowiskowych

| Zmienna           | Opis                                  |
| ----------------- | ------------------------------------- |
| PORT              | Port backendu                         |
| DB_HOST           | Adres serwera PostgreSQL              |
| DB_PORT           | Port PostgreSQL                       |
| DB_NAME           | Nazwa bazy danych                     |
| DB_USER           | Użytkownik PostgreSQL                 |
| DB_PASSWORD       | Hasło PostgreSQL                      |
| KEYCLOAK_BASE_URL | Adres serwera Keycloak                |
| KEYCLOAK_REALM    | Nazwa realm używanego przez aplikację |

---

## 5. Uruchomienie backendu

```bash
cd backend
npm install
node server.js
```

Backend będzie dostępny pod adresem:

```txt
http://localhost:3000
```

---

## 6. Uruchomienie frontendu

```bash
cd frontend
npm install
npm run dev
```

Frontend będzie dostępny pod adresem:

```txt
http://localhost:5173
```

---

# Funkcjonalności systemu

## Logowanie użytkownika

Użytkownik loguje się przy pomocy Keycloak.

Po zalogowaniu frontend otrzymuje token OAuth 2.0 i wykorzystuje go do komunikacji z backendem.

---

## Tworzenie zgłoszeń

Zalogowany użytkownik może:

* tworzyć zgłoszenia,
* przeglądać własne zgłoszenia,
* edytować własne zgłoszenia,
* usuwać własne zgłoszenia.

Każde zgłoszenie jest powiązane z adresem e-mail użytkownika pobranym z tokena JWT.

---

## Uprawnienia administratora

Administrator posiada dodatkowy endpoint:

```txt
GET /api/admin/tickets
```

pozwalający na przeglądanie wszystkich zgłoszeń.

---

# Endpointy API

## Endpoint publiczny

### GET /api/health

Sprawdzenie działania backendu.

Nie wymaga logowania.

---

## Endpointy zabezpieczone OAuth 2.0

### GET /api/tickets

Pobranie zgłoszeń aktualnie zalogowanego użytkownika.

### GET /api/tickets/count

Pobranie liczby zgłoszeń aktualnie zalogowanego użytkownika.

### POST /api/tickets

Dodanie nowego zgłoszenia.

### PUT /api/tickets/{id}

Edycja zgłoszenia.

### DELETE /api/tickets/{id}

Usunięcie zgłoszenia.

---

## Endpoint zależny od roli użytkownika

### GET /api/admin/tickets

Dostęp wyłącznie dla użytkowników posiadających rolę:

```txt
admin
```

---

# Authorization Server

Rolę Authorization Server pełni Keycloak.

Keycloak odpowiada za:

* logowanie użytkowników,
* zarządzanie rolami,
* wydawanie tokenów OAuth 2.0,
* obsługę OpenID Connect,
* obsługę PKCE.

Backend nie przechowuje haseł użytkowników i nie realizuje procesu logowania.

---

# PKCE

PKCE (Proof Key for Code Exchange) jest mechanizmem zabezpieczającym aplikacje frontendowe.

Podczas logowania:

1. Frontend generuje losowy `code_verifier`.
2. Na jego podstawie tworzy `code_challenge`.
3. `code_challenge` jest wysyłany do Keycloak.
4. Po zalogowaniu użytkownika Keycloak zwraca kod autoryzacyjny.
5. Frontend wysyła kod autoryzacyjny oraz oryginalny `code_verifier`.
6. Keycloak sprawdza zgodność obu wartości i wydaje token dostępu.

Dzięki temu przechwycenie samego kodu autoryzacyjnego nie pozwala na uzyskanie tokenu.

---

# Diagram komunikacji

```txt
+------------------+
|                  |
|     React        |
|                  |
+--------+---------+
         |
         | OAuth 2.0 + PKCE
         |
         v
+------------------+
|                  |
|    Keycloak      |
| Authorization    |
|     Server       |
|                  |
+--------+---------+
         |
         | Access Token JWT
         |
         v
+------------------+
|                  |
|     React        |
|                  |
+--------+---------+
         |
         | Bearer Token
         |
         v
+------------------+
|                  |
|     Backend      |
|                  |
|                  |
+--------+---------+
         |
         | SQL
         |
         v
+------------------+
|                  |
|   PostgreSQL     |
|                  |
+------------------+
```

# Podsumowanie

Projekt spełnia wymagania zadania:

* backend zabezpieczony OAuth 2.0,
* co najmniej 4 zabezpieczone endpointy,
* endpoint publiczny,
* endpoint zależny od roli użytkownika,
* frontend korzystający z backendu,
* baza danych PostgreSQL,
* skonfigurowany Authorization Server (Keycloak),
* obsługa PKCE,
* dokumentacja uruchomienia i działania systemu.
