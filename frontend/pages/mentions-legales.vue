<script setup lang="ts">
const { umamiWebsiteId } = useRuntimeConfig().public
useHead({
  title: 'Mentions légales - Deal Voyager',
  meta: [
    { name: 'description', content: 'Mentions légales du site Deal Voyager, comparateur de forfaits mobiles.' }
  ]
})
</script>

<template>
  <div>
    <div class="poster-shell poster-page-intro">
      <h1 class="poster-headline">Mentions légales</h1>
    </div>
    <div class="poster-paper"><div class="poster-shell poster-legal-text">
        <section>
        <h2>Éditeur du site</h2>
        <p>Le site <strong>Deal Voyager</strong> est édité par :</p>
        <p>
          Association NERIEUM<br />
          Association à but non lucratif (Loi 1908)
        </p>
        <p>
          Adresse :<br />
          6 Rue Pina Bausch<br />
          67380 Lingolsheim<br />
          France
        </p>
        <p><strong>Directeur de la publication :</strong> Adam SMAIL</p>
        </section>
        <section>
        <h2>Hébergement</h2>
        <p>Le site est hébergé par :</p>
        <p>
          Netcup<br />
          netcup GmbH<br />
          Daimlerstraße 9-11<br />
          76185 Karlsruhe<br />
          Allemagne
        </p>
        <p>
        <strong>Site web :</strong>{{ " " }}
        <a href="https://www.netcup.de" target="_blank" rel="noopener noreferrer">netcup.de</a>
        </p>
        </section>
        <section>
        <h2>Présentation du site</h2>
        <p>
        Le site <strong>Deal Voyager</strong> est un comparateur en ligne permettant de consulter et comparer différentes offres de forfaits mobiles proposées par des opérateurs de télécommunications.
        </p>
        <p>
        Les informations affichées sur le site sont fournies à titre informatif et peuvent évoluer à tout moment selon les modifications apportées par les opérateurs.
        </p>
        <p>
        Deal Voyager s'efforce de fournir des informations aussi exactes que possible, mais ne peut garantir l'exactitude ou l'actualité permanente des données présentées.
        </p>
        </section>
        <section>
        <h2>Fonctionnement du comparateur</h2>
        <p>
        Les offres présentées sur le site proviennent d'informations publiques disponibles sur les sites des opérateurs ou d'autres sources accessibles publiquement.
        </p>
        <p>Le comparateur peut notamment afficher :</p>
        <ul>
        <li>le prix mensuel des forfaits</li>
        <li>le volume de données inclus</li>
        <li>le prix par gigaoctet</li>
        <li>certains frais associés (carte SIM, activation, résiliation)</li>
        <li>certains indicateurs informatifs liés aux conditions tarifaires</li>
        </ul>
        <p>Ces informations sont fournies à titre indicatif.</p>
        <p>
        L'utilisateur est invité à vérifier les conditions exactes directement sur le site de l'opérateur avant toute souscription.
        </p>
        </section>
        <section>
        <h2>Responsabilité</h2>
        <p>Deal Voyager ne peut être tenu responsable :</p>
        <ul>
        <li>des modifications d'offres effectuées par les opérateurs</li>
        <li>des erreurs éventuelles dans les informations affichées</li>
        <li>des décisions prises par les utilisateurs sur la base des informations présentes sur le site</li>
        </ul>
        <p>Toute souscription à une offre se fait directement auprès de l'opérateur concerné.</p>
        </section>
        <section>
        <h2>Liens externes et affiliation</h2>
        <p>Le site Deal Voyager peut contenir des liens vers des sites externes appartenant à des opérateurs ou partenaires.</p>
        <p>
        Des <strong>liens d'affiliation</strong> pourront être proposés.
        Dans ce cas, lorsqu'un utilisateur clique sur ces liens et souscrit à une offre, une commission pourra être versée à l'éditeur du site, sans impact sur le prix payé par l'utilisateur.
        </p>
        <p>Ces éventuelles commissions pourraient contribuer au financement du fonctionnement et du développement du site.</p>
        </section>
        <section>
        <h2>Propriété intellectuelle</h2>
        <p>
        Les contenus propres au site Deal Voyager (textes, design, interface, code, structure et logo) sont protégés par le droit de la propriété intellectuelle.
        </p>
        <p>Toute reproduction ou diffusion sans autorisation est interdite.</p>
        <p>
        Les marques, logos et noms commerciaux des opérateurs mentionnés sur le site (notamment
        <strong>B&You</strong>,
        <strong>Sosh</strong>,
        <strong>RED by SFR</strong>,
        <strong>Free Mobile</strong>
        ou tout autre opérateur) sont la propriété exclusive de leurs titulaires respectifs.
        </p>
        <p>Leur présence sur le site a uniquement pour objectif d'identifier les offres comparées.</p>
        </section>
        <section>
        <h2>Données personnelles</h2>
        <p>
        Certaines données techniques liées à la navigation peuvent être collectées afin d'assurer le bon fonctionnement du site et d'améliorer l'expérience utilisateur.
        </p>
        <p>Les polices d'écriture sont hébergées sur ce site : leur affichage ne transmet rien à un tiers.</p>
        <template v-if="umamiWebsiteId">
        <p>Mesure d'audience</p>
        <p>
        Ce site mesure sa fréquentation avec Umami, un logiciel libre installé sur notre propre serveur. Aucun cookie n'est déposé et aucune donnée n'est transmise à un tiers.
        </p>
        <p>
        Sont enregistrés : les pages vues, le site de provenance, le type d'appareil et de navigateur, la langue, la localisation approximative déduite de l'adresse IP et les clics vers les opérateurs. L'adresse IP elle-même n'est pas conservée par cet outil.
        </p>
        <p>Pour ne pas être compté, activez l'option « Ne pas me pister » (Do Not Track) de votre navigateur.</p>
        </template>
        <p>Pour toute demande relative aux données personnelles, vous pouvez contacter :</p>
        <a href="mailto:contact@nerieum.fr">contact@nerieum.fr</a>
        </section>
        <section>
        <h2>Droit applicable</h2>
        <p>Les présentes mentions légales sont régies par le droit français.</p>
        <p>Tout litige relatif à l'utilisation du site sera soumis aux juridictions compétentes en France.</p>
        </section>
    </div></div>
  </div>
</template>
