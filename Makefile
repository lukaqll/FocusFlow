
.PHONY: *

LOAD_NVM := . ${HOME}/.nvm/nvm.sh

prisma:
	cd api && ./node_modules/.bin/prisma studio

prisma-migrate:
	$(LOAD_NVM) && cd api && npx prisma migrate deploy

api-test:
	$(LOAD_NVM) && nvm use && cd api && npm test
	
api-up:
	docker compose up